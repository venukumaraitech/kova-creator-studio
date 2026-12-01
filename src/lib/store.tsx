import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { defaultData, type AppData, type Card, type LibItem, type Profile, type Settings } from './types';
import { uid } from './util';
import { setContext } from './prompts';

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
  addLib(item: Omit<LibItem, 'id' | 'createdAt' | 'tags'> & { tags?: string[] }): LibItem;
  updateLib(id: string, patch: Partial<LibItem>): void;
  deleteLib(id: string): LibItem | undefined;
  restoreLib(item: LibItem): void;
  duplicateCard(id: string): Card | undefined;
  setLastVersion(v: string): void;
  replaceAll(d: AppData): void;
}

const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);

export function parseCount(s: string | number | undefined): number | undefined {
  if (s === undefined || s === '') return undefined;
  if (typeof s === 'number') return s;
  const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*([kKmM]?)/);
  if (!m) return undefined;
  return Math.round(parseFloat(m[1]) * (m[2].toLowerCase() === 'k' ? 1e3 : m[2].toLowerCase() === 'm' ? 1e6 : 1));
}

function migrate(raw: AppData | null): AppData {
  const base = defaultData();
  if (!raw) return base;
  return {
    ...base, ...raw,
    profile: { ...base.profile, ...raw.profile, style: { ...base.profile.style, ...(raw.profile?.style || {}) } },
    settings: {
      ...base.settings, ...raw.settings, team: { ...base.settings.team, ...(raw.settings?.team || {}) },
      // v0.6: the new Pop look is the default once; after that the creator's choice sticks
      ...(raw.settings && !raw.settings.popTheme ? { theme: 'light' as const, popTheme: true } : {}),
    },
    cards: (raw.cards || []).map(c => {
      const r = c.results as unknown as Record<string, unknown> | undefined;
      // v0.1 stored views as free text
      const results = r && typeof r.views === 'string' ? { ...r, views: parseCount(r.views as string), note: r.note as string } : c.results;
      return { ...c, platforms: c.platforms || [], notes: c.notes || '', results };
    }),
    library: raw.library || [],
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
    setContext(data);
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
    addLib: partial => {
      const item: LibItem = { id: uid(), createdAt: Date.now(), tags: [], ...partial };
      setData(d => ({ ...d, library: [item, ...d.library.filter(x => !(x.kind === item.kind && x.text === item.text))] }));
      return item;
    },
    updateLib: (id, patch) => setData(d => ({ ...d, library: d.library.map(x => (x.id === id ? { ...x, ...patch } : x)) })),
    deleteLib: id => {
      const it = data.library.find(x => x.id === id);
      setData(d => ({ ...d, library: d.library.filter(x => x.id !== id) }));
      return it;
    },
    setLastVersion: v => setData(d => ({ ...d, lastVersion: v })),
    restoreLib: it => setData(d => ({ ...d, library: [it, ...d.library] })),
    duplicateCard: id => {
      const src = data.cards.find(c => c.id === id);
      if (!src) return;
      const now = Date.now();
      const copy: Card = { ...structuredClone(src), id: uid(), title: src.title + ' (copy)', createdAt: now, updatedAt: now, scheduledAt: undefined, postedAt: undefined, results: undefined, column: src.column === 'posted' ? 'ready' : src.column };
      setData(d => ({ ...d, cards: [copy, ...d.cards] }));
      return copy;
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
