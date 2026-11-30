import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { COLUMNS, FORMATS, type Card, type Column, type Format } from '../lib/types';
import { Icon } from '../components/Icon';
import { Button, useToast } from '../components/ui';
import { nextAction, progress, suggestedColumn } from '../lib/next';
import { cx, relDay } from '../lib/util';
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
    else toast('Idea saved', { label: 'Open', run: () => nav({ view: 'card', id: c.id }) });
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

export function CardTile({ c, nav, draggable }: { c: Card; nav: Nav; draggable?: boolean }) {
  const na = nextAction(c);
  const p = progress(c);
  const late = !!c.scheduledAt && c.scheduledAt < Date.now() && c.column !== 'posted';
  return (
    <div className="tile" draggable={draggable}
      onDragStart={e => { e.dataTransfer.setData('text/card', c.id); e.dataTransfer.effectAllowed = 'move'; (e.currentTarget as HTMLElement).classList.add('dragging'); }}
      onDragEnd={e => (e.currentTarget as HTMLElement).classList.remove('dragging')}
      onClick={() => nav({ view: 'card', id: c.id, step: na?.step })}
      tabIndex={0} onKeyDown={e => e.key === 'Enter' && nav({ view: 'card', id: c.id, step: na?.step })}>
      <div className="tile-top">
        <span className={`fmt fmt-${c.format}`}>{FORMATS.find(f => f.id === c.format)!.label}</span>
        {c.scheduledAt && <span className={cx('tile-date', late && 'late')}><Icon name="clock" size={12} />{relDay(c.scheduledAt)}</span>}
      </div>
      <b className="tile-title">{c.title}</b>
      {c.column !== 'posted' && c.column !== 'idea' && <div className="mini-progress"><span style={{ width: `${p * 100}%` }} /></div>}
      {na && <span className="tile-next"><Icon name="arrowRight" size={12} />{na.label}</span>}
      {c.column === 'posted' && c.postedAt && <span className="tile-next done"><Icon name="check" size={12} />Posted {new Date(c.postedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>}
    </div>
  );
}

export function Pipeline({ nav }: { nav: Nav }) {
  const { data, updateCard, addCard } = useStore();
  const [q, setQ] = useState('');
  const [over, setOver] = useState<Column | null>(null);
  const [adding, setAdding] = useState<Column | null>(null);
  const [draft, setDraft] = useState('');

  const byCol = useMemo(() => {
    const ql = q.toLowerCase();
    const list = data.cards.filter(c => !ql || c.title.toLowerCase().includes(ql) || c.notes.toLowerCase().includes(ql));
    const m: Record<Column, Card[]> = { idea: [], research: [], script: [], ready: [], posted: [] };
    for (const c of list) m[c.column].push(c);
    m.posted.sort((a, b) => (b.postedAt || 0) - (a.postedAt || 0));
    (['idea', 'research', 'script', 'ready'] as Column[]).forEach(k => m[k].sort((a, b) => (a.scheduledAt ?? Infinity) - (b.scheduledAt ?? Infinity) || b.updatedAt - a.updatedAt));
    return m;
  }, [data.cards, q]);

  const mismatched = data.cards.filter(c => c.column !== 'posted' && suggestedColumn(c) !== c.column && COLUMNS.findIndex(x => x.id === suggestedColumn(c)) > COLUMNS.findIndex(x => x.id === c.column));

  return (
    <div className="page page-wide">
      <header className="page-head row">
        <div><h1>Pipeline</h1><p className="sub">Drag cards as they move. Click one to work on it.</p></div>
        <div className="head-actions">
          <div className="search-box"><Icon name="search" size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter cards" /></div>
          {mismatched.length > 0 && (
            <Button icon="wand" onClick={() => mismatched.forEach(c => updateCard(c.id, { column: suggestedColumn(c) }))}>
              Tidy {mismatched.length} card{mismatched.length > 1 ? 's' : ''}
            </Button>
          )}
        </div>
      </header>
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
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (draft.trim()) addCard({ title: draft.trim(), column: col.id }); setDraft(''); }
                      if (e.key === 'Escape') setAdding(null);
                    }} onBlur={() => { if (draft.trim()) addCard({ title: draft.trim(), column: col.id }); setAdding(null); }} />
                  <span className="meta">Enter to add · Esc to cancel</span>
                </div>
              )}
              {byCol[col.id].map(c => <CardTile key={c.id} c={c} nav={nav} draggable />)}
              {byCol[col.id].length === 0 && adding !== col.id && <p className="col-hint">{col.hint}</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
