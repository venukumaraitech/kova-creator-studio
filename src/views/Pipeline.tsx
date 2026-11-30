import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { COLUMNS, FORMATS, type Card, type Column, type Format } from '../lib/types';
import { Icon } from '../components/Icon';
import { Button, useContextMenu, useToast, type MenuItem } from '../components/ui';
import { Teleprompter } from '../components/Teleprompter';
import { nextAction, progress, suggestedColumn } from '../lib/next';
import { cx, relDay, shortDay } from '../lib/util';
import type { Nav } from '../App';

export function QuickAdd({ nav, placeholder = 'New idea…', column = 'idea' }: { nav: Nav; placeholder?: string; column?: Column }) {
  const { addCard } = useStore();
  const toast = useToast();
  const [v, setV] = useState('');
  const [format, setFormat] = useState<Format>('reel30');
  const submit = (open: boolean) => {
    if (!v.trim()) return;
    const c = addCard({ title: v.trim(), column, format });
    setV('');
    if (open) nav({ view: 'card', id: c.id, step: 'research' });
    else toast('Idea saved', { label: 'Open', run: () => nav({ view: 'card', id: c.id, step: 'research' }) });
  };
  return (
    <div className="quick-add">
      <Icon name="plus" size={16} />
      <input value={v} onChange={e => setV(e.target.value)} placeholder={placeholder}
        onKeyDown={e => { if (e.key === 'Enter') submit(e.metaKey || e.ctrlKey); }} />
      <select value={format} onChange={e => setFormat(e.target.value as Format)} aria-label="Format">
        {FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
      <Button size="sm" variant="primary" disabled={!v.trim()} onClick={() => submit(false)}>Add</Button>
    </div>
  );
}

/** Right-click actions shared by board, calendar and Today. */
export function useCardMenu(nav: Nav) {
  const { updateCard, deleteCard, restoreCard, duplicateCard } = useStore();
  const toast = useToast();
  const menu = useContextMenu();
  const itemsFor = (c: Card): MenuItem[] => {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(18, 0, 0, 0);
    return [
      { label: 'Open', icon: 'arrowRight', run: () => nav({ view: 'card', id: c.id, step: nextAction(c)?.step }) },
      'sep',
      ...COLUMNS.filter(col => col.id !== c.column).map(col => ({ label: `Move to ${col.label}`, run: () => updateCard(c.id, { column: col.id }) })),
      'sep',
      c.scheduledAt ? { label: 'Unschedule', icon: 'calendar', run: () => updateCard(c.id, { scheduledAt: undefined }) } : { label: 'Schedule tomorrow 6 PM', icon: 'calendar', run: () => updateCard(c.id, { scheduledAt: tomorrow.getTime() }) },
      { label: 'Duplicate', icon: 'plus', run: () => { duplicateCard(c.id); toast('Duplicated'); } },
      { label: 'Delete', icon: 'trash', danger: true, run: () => { const d = deleteCard(c.id); if (d) toast('Card deleted', { label: 'Undo', run: () => restoreCard(d) }); } },
    ];
  };
  return { open: (e: React.MouseEvent, c: Card) => menu.open(e, itemsFor(c)), node: menu.node };
}

export function CardTile({ c, nav, draggable, onMenu }: { c: Card; nav: Nav; draggable?: boolean; onMenu?: (e: React.MouseEvent, c: Card) => void }) {
  const { data } = useStore();
  const na = nextAction(c);
  const p = progress(c);
  const late = !!c.scheduledAt && c.scheduledAt < Date.now() && c.column !== 'posted';
  const pillar = data.profile.pillars.find(x => x.name === c.pillar);
  return (
    <div className="tile" draggable={draggable}
      onDragStart={e => { e.dataTransfer.setData('text/card', c.id); e.dataTransfer.effectAllowed = 'move'; (e.currentTarget as HTMLElement).classList.add('dragging'); }}
      onDragEnd={e => (e.currentTarget as HTMLElement).classList.remove('dragging')}
      onClick={() => nav({ view: 'card', id: c.id, step: na?.step })}
      onContextMenu={onMenu ? e => onMenu(e, c) : undefined}
      tabIndex={0} onKeyDown={e => e.key === 'Enter' && nav({ view: 'card', id: c.id, step: na?.step })}>
      <div className="tile-top">
        <span className={`fmt fmt-${c.format}`}>{FORMATS.find(f => f.id === c.format)!.label}</span>
        {pillar && <span className="tile-pillar" title={pillar.name}><i style={{ background: pillar.color }} />{pillar.name}</span>}
      </div>
      <b className="tile-title">{c.title}</b>
      {c.column !== 'posted' && c.column !== 'idea' && <div className="mini-progress"><span style={{ width: `${p * 100}%` }} /></div>}
      {na && (
        <div className="tile-foot">
          <span className="tile-next"><Icon name="arrowRight" size={12} />{na.label}</span>
          {c.scheduledAt && <span className={cx('tile-date', late && 'late')} title={relDay(c.scheduledAt)}><Icon name="clock" size={12} />{shortDay(c.scheduledAt)}</span>}
        </div>
      )}
      {c.column === 'posted' && (c.results?.views
        ? <span className="tile-next done"><Icon name="chart" size={12} />{c.results.views.toLocaleString()} views</span>
        : <span className="tile-next attn"><Icon name="chart" size={12} />Log results</span>)}
    </div>
  );
}

export function Pipeline({ nav }: { nav: Nav }) {
  const { data, updateCard, addCard } = useStore();
  const [q, setQ] = useState('');
  const [pillar, setPillar] = useState('');
  const [over, setOver] = useState<Column | null>(null);
  const [adding, setAdding] = useState<Column | null>(null);
  const [draft, setDraft] = useState('');
  const [session, setSession] = useState(false);
  const menu = useCardMenu(nav);

  const byCol = useMemo(() => {
    const ql = q.toLowerCase();
    const list = data.cards.filter(c => (!ql || c.title.toLowerCase().includes(ql) || c.notes.toLowerCase().includes(ql)) && (!pillar || c.pillar === pillar));
    const m: Record<Column, Card[]> = { idea: [], research: [], script: [], ready: [], posted: [] };
    for (const c of list) m[c.column].push(c);
    m.posted.sort((a, b) => (b.postedAt || 0) - (a.postedAt || 0));
    (['idea', 'research', 'script', 'ready'] as Column[]).forEach(k => m[k].sort((a, b) => (a.scheduledAt ?? Infinity) - (b.scheduledAt ?? Infinity) || b.updatedAt - a.updatedAt));
    return m;
  }, [data.cards, q, pillar]);

  const behind = data.cards.filter(c => c.column !== 'posted' && COLUMNS.findIndex(x => x.id === suggestedColumn(c)) > COLUMNS.findIndex(x => x.id === c.column));
  const recordable = data.cards.filter(c => c.column !== 'posted' && c.script?.trim()).sort((a, b) => (a.scheduledAt ?? Infinity) - (b.scheduledAt ?? Infinity));
  const add = (col: Column) => { if (draft.trim()) addCard({ title: draft.trim(), column: col, pillar: pillar || undefined }); setDraft(''); };

  return (
    <div className="page page-wide">
      <header className="page-head row">
        <div><h1>Pipeline</h1><p className="sub">Drag cards as they move. Right-click for quick actions.</p></div>
        <div className="head-actions">
          <div className="search-box"><Icon name="search" size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter cards" /></div>
          {behind.length > 0 && (
            <Button icon="wand" title="Move cards to the column that matches their progress" onClick={() => behind.forEach(c => updateCard(c.id, { column: suggestedColumn(c) }))}>
              Tidy {behind.length}
            </Button>
          )}
          {recordable.length > 0 && <Button variant="primary" icon="play" onClick={() => setSession(true)}>Record session · {recordable.length}</Button>}
        </div>
      </header>
      {data.profile.pillars.length > 0 && (
        <div className="chips pillar-filter">
          <button className={cx('chip', !pillar && 'on')} onClick={() => setPillar('')}>All pillars</button>
          {data.profile.pillars.map(p => (
            <button key={p.id} className={cx('chip', pillar === p.name && 'on')} onClick={() => setPillar(x => (x === p.name ? '' : p.name))}>
              <i className="dot" style={{ background: p.color }} />{p.name}
            </button>
          ))}
        </div>
      )}
      <div className="board">
        {COLUMNS.map(col => (
          <section key={col.id} className={cx('col', over === col.id && 'over')}
            onDragOver={e => { e.preventDefault(); setOver(col.id); }}
            onDragLeave={() => setOver(o => (o === col.id ? null : o))}
            onDrop={e => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/card'); if (id) updateCard(id, { column: col.id }); }}>
            <header className="col-head">
              <span className={`dot col-${col.id}`} /><b>{col.label}</b><em>{byCol[col.id].length}</em>
              {col.id !== 'posted' && <button className="col-add" title={`Add to ${col.label}`} onClick={() => { setAdding(col.id); setDraft(''); }}><Icon name="plus" size={14} /></button>}
            </header>
            <div className="col-body">
              {adding === col.id && (
                <div className="tile adding">
                  <textarea autoFocus value={draft} rows={2} placeholder="Working title…" onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(col.id); }
                      if (e.key === 'Escape') setAdding(null);
                    }} onBlur={() => { add(col.id); setAdding(null); }} />
                  <span className="meta">Enter to add · Esc to cancel</span>
                </div>
              )}
              {byCol[col.id].map(c => <CardTile key={c.id} c={c} nav={nav} draggable onMenu={menu.open} />)}
              {byCol[col.id].length === 0 && adding !== col.id && <p className="col-hint">{col.hint}</p>}
            </div>
          </section>
        ))}
      </div>
      {menu.node}
      {session && <Teleprompter scripts={recordable.map(c => ({ title: c.title, text: c.script! }))} close={() => setSession(false)} />}
    </div>
  );
}
