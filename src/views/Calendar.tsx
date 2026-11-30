import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { Button, useToast } from '../components/ui';
import { progress } from '../lib/next';
import { cx } from '../lib/util';
import { CardTile, useCardMenu } from './Pipeline';
import type { Nav } from '../App';

export function CalendarView({ nav }: { nav: Nav }) {
  const { data, updateCard } = useStore();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [over, setOver] = useState<string | null>(null);
  const menu = useCardMenu(nav);
  const toast = useToast();

  /** Spread unscheduled posts over the next 7 days: goal-many evenly spaced slots at the usual time, skipping taken days. */
  const planWeek = () => {
    const goal = Math.min(7, data.profile.weeklyGoal || 3);
    const [hh, mm] = (data.profile.postTime || '18:00').split(':').map(Number);
    const taken = new Set(data.cards.filter(c => c.scheduledAt && c.column !== 'posted').map(c => new Date(c.scheduledAt!).toDateString()));
    const queue = [...unscheduled].sort((a, b) => progress(b) - progress(a));
    const slots: Date[] = [];
    for (let i = 0; i < goal; i++) {
      for (let off = Math.round((i * 7) / goal) + 1; off <= 7; off++) {
        const d = new Date(); d.setDate(d.getDate() + off); d.setHours(hh, mm, 0, 0);
        if (!taken.has(d.toDateString()) && !slots.some(s => s.toDateString() === d.toDateString())) { slots.push(d); break; }
      }
    }
    const plan = queue.slice(0, slots.length).map((c, i) => ({ id: c.id, at: slots[i].getTime() }));
    if (!plan.length) { toast('Your week already looks full'); return; }
    plan.forEach(p => updateCard(p.id, { scheduledAt: p.at }));
    toast(`Planned ${plan.length} post${plan.length > 1 ? 's' : ''} this week`, { label: 'Undo', run: () => plan.forEach(p => updateCard(p.id, { scheduledAt: undefined })) });
  };

  const [mode, setMode] = useState<'upcoming' | 'month'>('upcoming');
  const [weekOff, setWeekOff] = useState(0);
  const days = useMemo(() => {
    if (mode === 'upcoming') {
      const t = new Date(); const start = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7) + weekOff * 7);
      return Array.from({ length: 35 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    const start = new Date(month); start.setDate(1 - ((month.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month, mode, weekOff]);
  const fmtD = (d: Date) => d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const heading = mode === 'month' ? month.toLocaleDateString([], { month: 'long', year: 'numeric' }) : weekOff === 0 ? 'Next 5 weeks' : `${fmtD(days[0])} – ${fmtD(days[days.length - 1])}`;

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
        <div><h1>{heading}</h1><p className="sub">Drag posts onto a day to schedule them.</p></div>
        <div className="head-actions">
          {unscheduled.length > 0 && <Button variant="primary" icon="wand" onClick={planWeek}>Plan my week</Button>}
          <div className="segmented"><button className={cx(mode === 'upcoming' && 'on')} onClick={() => setMode('upcoming')}>Upcoming</button><button className={cx(mode === 'month' && 'on')} onClick={() => setMode('month')}>Month</button></div>
          <Button icon="chevronLeft" title="Back" onClick={() => mode === 'month' ? setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1)) : setWeekOff(w => w - 4)} />
          <Button onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setWeekOff(0); }}>Today</Button>
          <Button icon="chevronRight" title="Forward" onClick={() => mode === 'month' ? setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1)) : setWeekOff(w => w + 4)} />
        </div>
      </header>
      <div className="cal-wrap">
        <div className="cal">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="cal-dow">{d}</div>)}
          {days.map(d => {
            const k = d.toDateString();
            return (
              <div key={k} className={cx('cal-day', (mode === 'month' ? d.getMonth() !== month.getMonth() : d.getTime() < new Date(new Date().toDateString()).getTime()) && 'other', k === today && 'today', over === k && 'over')}
                onDragOver={e => { e.preventDefault(); setOver(k); }} onDragLeave={() => setOver(o => (o === k ? null : o))}
                onDrop={e => { e.preventDefault(); setOver(null); dropOn(d, e.dataTransfer.getData('text/card')); }}>
                <span className="cal-num">{d.getDate()}{(d.getDate() === 1 || (mode === 'upcoming' && d === days[0])) && <small>{d.toLocaleDateString([], { month: 'short' })}</small>}</span>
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
