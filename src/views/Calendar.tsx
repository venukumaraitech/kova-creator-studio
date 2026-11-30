import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { Button } from '../components/ui';
import { cx } from '../lib/util';
import { CardTile, useCardMenu } from './Pipeline';
import type { Nav } from '../App';

export function CalendarView({ nav }: { nav: Nav }) {
  const { data, updateCard } = useStore();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [over, setOver] = useState<string | null>(null);
  const menu = useCardMenu(nav);

  const days = useMemo(() => {
    const start = new Date(month); start.setDate(1 - ((month.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const byDay = useMemo(() => {
    const m: Record<string, typeof data.cards> = {};
    for (const c of data.cards) {
      const t = c.column === 'posted' ? c.postedAt ?? c.scheduledAt : c.scheduledAt;
      if (!t) continue;
      const k = new Date(t).toDateString();
      (m[k] ||= []).push(c);
    }
    return m;
  }, [data.cards]);

  const unscheduled = data.cards.filter(c => !c.scheduledAt && c.column !== 'posted' && c.column !== 'idea');
  const today = new Date().toDateString();

  const dropOn = (d: Date, id: string) => {
    const c = data.cards.find(x => x.id === id); if (!c) return;
    const base = c.scheduledAt ? new Date(c.scheduledAt) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18);
    updateCard(id, { scheduledAt: new Date(d.getFullYear(), d.getMonth(), d.getDate(), base.getHours(), base.getMinutes()).getTime() });
  };

  return (
    <div className="page page-wide">
      <header className="page-head row">
        <div><h1>{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h1><p className="sub">Drag posts onto a day to schedule them.</p></div>
        <div className="head-actions">
          <Button icon="chevronLeft" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))} />
          <Button onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Today</Button>
          <Button icon="chevronRight" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))} />
        </div>
      </header>
      <div className="cal-wrap">
        <div className="cal">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="cal-dow">{d}</div>)}
          {days.map(d => {
            const k = d.toDateString();
            return (
              <div key={k} className={cx('cal-day', d.getMonth() !== month.getMonth() && 'other', k === today && 'today', over === k && 'over')}
                onDragOver={e => { e.preventDefault(); setOver(k); }} onDragLeave={() => setOver(o => (o === k ? null : o))}
                onDrop={e => { e.preventDefault(); setOver(null); dropOn(d, e.dataTransfer.getData('text/card')); }}>
                <span className="cal-num">{d.getDate()}</span>
                {(byDay[k] || []).map(c => (
                  <button key={c.id} draggable onDragStart={e => e.dataTransfer.setData('text/card', c.id)}
                    className={`cal-item col-${c.column}`} onClick={() => nav({ view: 'card', id: c.id, step: 'publish' })} onContextMenu={e => menu.open(e, c)} title={c.title}>
                    <span>{new Date((c.column === 'posted' ? c.postedAt : c.scheduledAt) || 0).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>{c.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <aside className="cal-side">
          <h4>Not scheduled yet</h4>
          {unscheduled.length === 0 ? <p className="muted">Everything in progress has a date.</p> : unscheduled.map(c => <CardTile key={c.id} c={c} nav={nav} draggable onMenu={menu.open} />)}
        </aside>
      </div>
      {menu.node}
    </div>
  );
}
