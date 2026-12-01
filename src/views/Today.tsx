import { useMemo, useState } from 'react';
import { Teleprompter } from '../components/Teleprompter';
import { FocusMode } from '../components/FocusMode';
import { Mascot } from '../components/Mascot';
import { useStore } from '../lib/store';
import { Icon } from '../components/Icon';
import { Button, Empty } from '../components/ui';
import { nextAction, progress, STEPS } from '../lib/next';
import { FORMATS } from '../lib/types';
import { relDay, startOfWeek, timeAgo } from '../lib/util';
import type { Nav } from '../App';
import { QuickAdd } from './Pipeline';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function Today({ nav }: { nav: Nav }) {
  const { data } = useStore();
  const { cards, profile } = data;

  const stats = useMemo(() => {
    const week = startOfWeek();
    const postedWeek = cards.filter(c => c.postedAt && c.postedAt >= week).length;
    // streak = consecutive weeks (ending this or last week) with at least one post
    let streak = 0;
    for (let w = 0; w < 52; w++) {
      const from = week - w * 7 * 86400e3, to = from + 7 * 86400e3;
      const has = cards.some(c => c.postedAt && c.postedAt >= from && c.postedAt < to);
      if (has) streak++; else if (w > 0) break;
    }
    return {
      postedWeek, streak,
      ideas: cards.filter(c => c.column === 'idea').length,
      inProgress: cards.filter(c => ['research', 'script'].includes(c.column)).length,
      ready: cards.filter(c => c.column === 'ready').length,
    };
  }, [cards]);

  const focus = useMemo(() => cards
    .filter(c => c.column !== 'posted')
    .sort((a, b) => (a.scheduledAt ?? Infinity) - (b.scheduledAt ?? Infinity) || b.updatedAt - a.updatedAt)
    .slice(0, 5), [cards]);

  const upcoming = useMemo(() => cards
    .filter(c => c.scheduledAt && c.scheduledAt > Date.now() - 3600e3 && c.column !== 'posted')
    .sort((a, b) => a.scheduledAt! - b.scheduledAt!).slice(0, 5), [cards]);

  const [session, setSession] = useState(false);
  const [focusing, setFocusing] = useState<string | null>(null);
  const recordable = cards.filter(c => c.column !== 'posted' && c.script?.trim()).sort((a, b) => (a.scheduledAt ?? Infinity) - (b.scheduledAt ?? Infinity));
  const unlogged = cards.filter(c => c.column === 'posted' && !c.results?.views && c.postedAt && Date.now() - c.postedAt > 2 * 86400e3);
  const balance = useMemo(() => {
    const since = Date.now() - 30 * 86400e3;
    const recent = cards.filter(c => (c.postedAt ?? c.updatedAt) > since && c.column !== 'idea');
    return profile.pillars.map(p => ({ ...p, n: recent.filter(c => c.pillar === p.name).length }));
  }, [cards, profile.pillars]);
  const balTotal = balance.reduce((a, b) => a + b.n, 0);
  const neglected = balTotal > 2 ? balance.filter(b => b.n === 0).map(b => b.name) : [];
  const goal = profile.weeklyGoal || 3;
  const pct = Math.min(1, stats.postedWeek / goal);
  const first = profile.name.split(' ')[0];

  return (
    <div className="page">
      <header className="page-head hero">
        <div>
          <p className="eyebrow">{new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>{greeting()}{first ? `, ${first}` : ''}.</h1>
          <p className="sub">
            {stats.ready > 0 ? `${stats.ready} post${stats.ready > 1 ? 's are' : ' is'} ready to go. ` : ''}
            {focus.length ? 'Here\'s what will move you forward today.' : 'Start with one idea. That\'s all it takes.'}
          </p>
        </div>
        <QuickAdd nav={nav} placeholder="Capture an idea before it's gone…" />
      </header>

      {focus[0] && (() => {
        const c = focus[0], na = nextAction(c)!;
        return (
          <section className="focus-hero">
            <Mascot mood="wave" size={118} />
            <div>
              <span className="fh-label">Your one thing right now</span>
              <h2>{na.label}: {c.title}</h2>
              <p>{FORMATS.find(f => f.id === c.format)!.label}{c.scheduledAt ? ` · posting ${relDay(c.scheduledAt).toLowerCase()}` : ''} · {Math.round(progress(c) * 100)}% done. Close every other tab — just this.</p>
            </div>
            <div className="fh-actions">
              <Button variant="primary" size="lg" icon="target" onClick={() => setFocusing(c.id)}>Start focus session</Button>
              <Button icon="arrowRight" onClick={() => nav({ view: 'card', id: c.id, step: na.step })}>Open post</Button>
            </div>
          </section>
        );
      })()}

      <section className="stat-row">
        <div className="stat goal">
          <svg viewBox="0 0 44 44" className="ring">
            <circle cx="22" cy="22" r="18" className="ring-bg" />
            {pct > 0 && <circle cx="22" cy="22" r="18" className="ring-fg" strokeDasharray={`${pct * 113.1} 113.1`} />}
          </svg>
          <div><b>{stats.postedWeek}<small>/{goal}</small></b><span>Posted this week</span></div>
        </div>
        <div className="stat"><Icon name="flame" size={18} className="ic-amber" /><div><b>{stats.streak}<small> wk</small></b><span>Posting streak</span></div></div>
        <div className="stat clickable" onClick={() => nav({ view: 'pipeline' })}><Icon name="bulb" size={18} /><div><b>{stats.ideas}</b><span>Ideas waiting</span></div></div>
        <div className="stat clickable" onClick={() => nav({ view: 'pipeline' })}><Icon name="edit" size={18} /><div><b>{stats.inProgress}</b><span>In progress</span></div></div>
        <div className="stat clickable" onClick={() => nav({ view: 'pipeline' })}><Icon name="check" size={18} className="ic-green" /><div><b>{stats.ready}</b><span>Ready to post</span></div></div>
      </section>

      <div className="today-grid">
        <section>
          <div className="section-head"><h2>{focus.length > 1 ? 'Up next' : 'Continue where you left off'}</h2></div>
          {focus.length === 0 ? (
            <Empty icon="sparkle" mood="think" title="Your studio is empty" body="Add an idea above, or let the Idea Lab suggest ten angles from your niche."
              action={<Button variant="primary" icon="bulb" onClick={() => nav({ view: 'ideas' })}>Open Idea Lab</Button>} />
          ) : focus.length === 1 ? (
            <div className="hint-card"><Icon name="sparkle" size={16} /><p>That's your only post in progress. Add another idea above so you never run dry.</p></div>
          ) : (
            <div className="focus-list">
              {focus.slice(1).map(c => {
                const na = nextAction(c)!;
                const step = STEPS.find(s => s.id === na.step)!;
                return (
                  <button key={c.id} className="focus-card" onClick={() => nav({ view: 'card', id: c.id, step: na.step })}>
                    <div className="focus-icon"><Icon name={step.icon} size={18} /></div>
                    <div className="focus-body">
                      <span className="focus-next">Next: {na.label}</span>
                      <b>{c.title}</b>
                      <span className="meta">
                        {FORMATS.find(f => f.id === c.format)!.label} · {c.scheduledAt ? relDay(c.scheduledAt) : `edited ${timeAgo(c.updatedAt)}`}
                      </span>
                    </div>
                    <div className="mini-progress"><span style={{ width: `${progress(c) * 100}%` }} /></div>
                    <Icon name="arrowRight" size={16} className="focus-arrow" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside>
          {recordable.length > 0 && (
            <button className="record-cta" onClick={() => setSession(true)}>
              <span className="rc-icon"><Icon name="play" size={18} /></span>
              <span><b>Record session</b><small>{recordable.length} script{recordable.length > 1 ? 's' : ''} ready to film back-to-back in the teleprompter</small></span>
              <Icon name="arrowRight" size={16} />
            </button>
          )}
          {unlogged.length > 0 && (
            <button className="log-cta" onClick={() => nav({ view: 'card', id: unlogged[0].id, step: 'publish' })}>
              <Icon name="chart" size={16} />
              <span><b>How did “{unlogged[0].title}” do?</b><small>Log views and saves so Kova learns what works for you{unlogged.length > 1 ? ` · ${unlogged.length - 1} more` : ''}</small></span>
            </button>
          )}
          <div className="section-head"><h2>Coming up</h2><Button size="sm" onClick={() => nav({ view: 'calendar' })}>Calendar</Button></div>
          <div className="panel">
            {upcoming.length === 0 ? <p className="muted pad">Nothing scheduled. Pick a ready post and give it a date — you'll get a spoken reminder the day before.</p> :
              upcoming.map(c => (
                <button key={c.id} className="up-row" onClick={() => nav({ view: 'card', id: c.id, step: 'publish' })}>
                  <div className="up-date">
                    <b>{new Date(c.scheduledAt!).getDate()}</b>
                    <span>{new Date(c.scheduledAt!).toLocaleDateString([], { month: 'short' })}</span>
                  </div>
                  <div><b>{c.title}</b><span className="meta">{relDay(c.scheduledAt!)}</span></div>
                  <span className={`pill col-${c.column}`}>{c.column === 'ready' ? 'Ready' : 'Not ready'}</span>
                </button>
              ))}
          </div>
          {balance.length > 0 && (
            <div className="panel pad balance">
              <div className="section-head"><h2>Pillar balance</h2><span className="meta">last 30 days</span></div>
              <div className="bal-bar">{balTotal === 0 ? <span className="bal-empty" /> : balance.filter(b => b.n).map(b => <span key={b.id} style={{ flex: b.n, background: b.color }} title={`${b.name}: ${b.n}`} />)}</div>
              <div className="bal-legend">{balance.map(b => <span key={b.id}><i style={{ background: b.color }} />{b.name} <b>{b.n}</b></span>)}</div>
              {neglected.length > 0 && <p className="meta bal-tip">You haven't touched <b>{neglected.join(', ')}</b> lately. <a onClick={() => nav({ view: 'ideas' })}>Get ideas →</a></p>}
            </div>
          )}
          {!profile.pastScripts.some(s => s.trim()) && (
            <div className="tip">
              <Icon name="sparkle" size={16} />
              <div><b>Make the AI sound like you</b><p>Paste 2–3 of your past scripts in your Creator profile. It's the biggest quality boost you can give it.</p>
                <Button size="sm" variant="subtle" onClick={() => nav({ view: 'profile' })}>Add scripts</Button></div>
            </div>
          )}
        </aside>
      </div>
      {focusing && <FocusMode cardId={focusing} close={() => setFocusing(null)} />}
      {session && <Teleprompter scripts={recordable.map(c => ({ title: c.title, text: c.script! }))} close={() => setSession(false)} />}
    </div>
  );
}
