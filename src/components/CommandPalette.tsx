import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { Icon, type IconName } from './Icon';
import { cx } from '../lib/util';
import type { Nav } from '../App';

type Item = { id: string; label: string; hint?: string; icon: IconName; run(): void };

export function CommandPalette({ nav, close }: { nav: Nav; close(): void }) {
  const { data, addCard, addLib } = useStore();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const ql = q.trim().toLowerCase();
    const base: Item[] = [
      { id: 'today', label: 'Go to Today', icon: 'home', run: () => nav({ view: 'today' }) },
      { id: 'pipe', label: 'Go to Pipeline', icon: 'board', run: () => nav({ view: 'pipeline' }) },
      { id: 'lab', label: 'Open Idea Lab', icon: 'bulb', run: () => nav({ view: 'ideas' }) },
      { id: 'cal', label: 'Open Calendar', icon: 'calendar', run: () => nav({ view: 'calendar' }) },
      { id: 'lib', label: 'Open Swipe file', icon: 'star', run: () => nav({ view: 'library' }) },
      { id: 'ins', label: 'Open Insights', icon: 'chart', run: () => nav({ view: 'insights' }) },
      { id: 'prof', label: 'Edit creator profile', icon: 'user', run: () => nav({ view: 'profile' }) },
      { id: 'set', label: 'Settings', icon: 'settings', run: () => nav({ view: 'settings' }) },
    ];
    const cards: Item[] = data.cards.map(c => ({ id: c.id, label: c.title, hint: c.column, icon: 'script', run: () => nav({ view: 'card', id: c.id }) }));
    const all = [...base, ...cards].filter(i => !ql || i.label.toLowerCase().includes(ql));
    if (ql) {
      all.unshift({ id: 'hook', label: `Save hook to swipe file: “${q.trim()}”`, icon: 'star', run: () => addLib({ kind: 'hook', text: q.trim() }) });
      all.unshift({ id: 'new', label: `New post: “${q.trim()}”`, icon: 'plus', run: () => { const c = addCard({ title: q.trim() }); nav({ view: 'card', id: c.id, step: 'research' }); } });
    }
    return all.slice(0, 12);
  }, [q, data.cards, nav, addCard, addLib]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => { listRef.current?.children[sel]?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  return (
    <div className="overlay" onMouseDown={close}>
      <div className="palette" onMouseDown={e => e.stopPropagation()}>
        <div className="palette-input">
          <Icon name="search" size={16} />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search cards, jump anywhere, or type a new idea…"
            onKeyDown={e => {
              if (e.key === 'Escape') close();
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
              if (e.key === 'Enter' && items[sel]) { items[sel].run(); close(); }
            }} />
        </div>
        <div className="palette-list" ref={listRef}>
          {items.map((it, k) => (
            <button key={it.id} className={cx('palette-item', k === sel && 'on')} onMouseEnter={() => setSel(k)} onClick={() => { it.run(); close(); }}>
              <Icon name={it.icon} size={15} /><span>{it.label}</span>{it.hint && <em>{it.hint}</em>}
            </button>
          ))}
          {items.length === 0 && <p className="muted pad">Nothing found.</p>}
        </div>
      </div>
    </div>
  );
}
