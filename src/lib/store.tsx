import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { defaultData, type AppData, type Card, type Profile, type Settings } from './types';
import { uid } from './util';

interface Store {
  data: AppData;
  ready: boolean;
  keyStatus: { ai: boolean; search: boolean; encrypted: boolean };
  refreshKeys(): Promise<void>;
  setProfile(p: Partial<Profile>): void;
  setSettings(s: Partial<Settings>): void;
  finishOnboarding(): void;
  addCard(c: Partial<Card>): Card;
  updateCard(id: string, patch: Partial<Card> | ((c: Card) => Partial<Card>)): void;
  deleteCard(id: string): Card | undefined;
  restoreCard(c: Card): void;
  markReminded(key: string): void;
  replaceAll(d: AppData): void;
}

const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);

function migrate(raw: AppData | null): AppData {
  const base = defaultData();
  if (!raw) return base;
  return {
    ...base, ...raw,
    profile: { ...base.profile, ...raw.profile },
    settings: { ...base.settings, ...raw.settings },
    cards: (raw.cards || []).map(c => ({ ...c, platforms: c.platforms || [], notes: c.notes || '' })),
    reminded: raw.reminded || {},
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(defaultData);
  const [ready, setReady] = useState(false);
  const [keyStatus, setKeyStatus] = useState({ ai: false, search: false, encrypted: true });
  const saveTimer = useRef<number>(0);
  const latest = useRef(data);

  const refreshKeys = useCallback(async () => setKeyStatus(await window.kova.secretsStatus()), []);

  useEffect(() => {
    (async () => {
      setData(migrate(await window.kova.load()));
      await refreshKeys();
      setReady(true);
    })();
  }, [refreshKeys]);

  // debounced autosave + flush on close
  useEffect(() => {
    latest.current = data;
    if (!ready) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => window.kova.save(data), 400);
  }, [data, ready]);
  useEffect(() => {
    const flush = () => window.kova.save(latest.current);
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);

  const store: Store = {
    data, ready, keyStatus, refreshKeys,
    setProfile: p => setData(d => ({ ...d, profile: { ...d.profile, ...p } })),
    setSettings: s => setData(d => ({ ...d, settings: { ...d.settings, ...s } })),
    finishOnboarding: () => setData(d => ({ ...d, onboarded: true })),
    addCard: partial => {
      const now = Date.now();
      const card: Card = {
        id: uid(), title: 'Untitled idea', notes: '', column: 'idea', format: 'reel30',
        platforms: data.profile.platforms.length ? [...data.profile.platforms] : ['instagram'],
        createdAt: now, updatedAt: now, ...partial,
      };
      setData(d => ({ ...d, cards: [card, ...d.cards] }));
      return card;
    },
    updateCard: (id, patch) => setData(d => ({
      ...d,
      cards: d.cards.map(c => {
        if (c.id !== id) return c;
        const p = typeof patch === 'function' ? patch(c) : patch;
        const next = { ...c, ...p, updatedAt: Date.now() };
        if (p.column === 'posted' && !c.postedAt) next.postedAt = Date.now();
        return next;
      }),
    })),
    deleteCard: id => {
      const c = data.cards.find(x => x.id === id);
      setData(d => ({ ...d, cards: d.cards.filter(x => x.id !== id) }));
      return c;
    },
    restoreCard: c => setData(d => ({ ...d, cards: [c, ...d.cards] })),
    markReminded: key => setData(d => ({ ...d, reminded: { ...d.reminded, [key]: Date.now() } })),
    replaceAll: d => setData(migrate(d)),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
