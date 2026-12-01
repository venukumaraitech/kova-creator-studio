import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import { insightsPrompt } from '../lib/prompts';
import { FORMATS, type Card } from '../lib/types';
import { Icon } from '../components/Icon';
import { Markdown } from '../components/Markdown';
import { Button, CopyButton, Empty, ErrorNote, Spinner } from '../components/ui';
import { cx, startOfWeek } from '../lib/util';
import { BulkImport } from '../components/ScreenshotImport';
import type { Nav } from '../App';

const fmtNum = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n)));
const eng = (c: Card) => { const r = c.results!; return r.views ? ((r.likes || 0) + (r.comments || 0) + (r.shares || 0) + (r.saves || 0)) / r.views : 0; };

/** Horizontal bars: one hue (magnitude), value label at the bar end, hover tooltip. */
function BarList({ rows, unit }: { rows: { label: string; value: number; sub: string; dot?: string }[]; unit: string }) {
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <div className="barlist" role="table">
      {rows.map(r => (
        <div key={r.label} className="bar-row" role="row" tabIndex={0}>
          <span className="bar-label" role="cell">{r.dot && <i style={{ background: r.dot }} />}{r.label}</span>
          <span className="bar-track" role="cell"><span className="bar-fill" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="bar-val" role="cell">{fmtNum(r.value)}</span>
          <span className="hover-tip">{r.label}: <b>{fmtNum(r.value)}</b> {unit} · {r.sub}</span>
        </div>
      ))}
    </div>
  );
}

export function InsightsView({ nav }: { nav: Nav }) {
  const { data } = useStore();
  const gen = useGenerate();
  const [sort, setSort] = useState<'views' | 'eng'>('views');
  const [importing, setImporting] = useState(false);
  const posted = data.cards.filter(c => c.column === 'posted');
  const measured = posted.filter(c => c.results?.views);

  const s = useMemo(() => {
    const total = measured.reduce((a, c) => a + (c.results!.views || 0), 0);
    const avg = measured.length ? total / measured.length : 0;
    const avgEng = measured.length ? measured.reduce((a, c) => a + eng(c), 0) / measured.length : 0;
    const follows = measured.reduce((a, c) => a + (c.results!.follows || 0), 0);
    const group = (key: (c: Card) => string | undefined) => {
      const m = new Map<string, Card[]>();
      for (const c of measured) { const k = key(c); if (k) m.set(k, [...(m.get(k) || []), c]); }
      return [...m.entries()].map(([label, cs]) => ({ label, value: cs.reduce((a, c) => a + (c.results!.views || 0), 0) / cs.length, sub: `${cs.length} post${cs.length > 1 ? 's' : ''}` }))
        .sort((a, b) => b.value - a.value);
    };
    const byFormat = group(c => FORMATS.find(f => f.id === c.format)?.label);
    const byPillar = group(c => c.pillar).map(r => ({ ...r, dot: data.profile.pillars.find(p => p.name === r.label)?.color }));
    // posts per week, last 12 weeks
    const w0 = startOfWeek();
    const weeks = Array.from({ length: 12 }, (_, i) => {
      const from = w0 - (11 - i) * 7 * 86400e3;
      return { from, n: posted.filter(c => c.postedAt && c.postedAt >= from && c.postedAt < from + 7 * 86400e3).length };
    });
    return { total, avg, avgEng, follows, byFormat, byPillar, weeks };
  }, [measured, posted, data.profile.pillars]);

  const top = [...measured].sort((a, b) => (sort === 'views' ? (b.results!.views || 0) - (a.results!.views || 0) : eng(b) - eng(a))).slice(0, 8);
  const goal = data.profile.weeklyGoal || 3;
  const weekMax = Math.max(goal, ...s.weeks.map(w => w.n));

  const analyse = () => {
    const rows = measured.map(c => `- "${c.title}" | ${FORMATS.find(f => f.id === c.format)!.label}${c.pillar ? ` | pillar: ${c.pillar}` : ''} | ${c.results!.views} views | ${(eng(c) * 100).toFixed(1)}% engagement${c.hooks?.chosen ? ` | hook: "${c.hooks.chosen}"` : ''}${c.results!.note ? ` | note: ${c.results!.note}` : ''}`).join('\n');
    gen.run(insightsPrompt(data.profile, rows), { job: 'think', boost: 0.2, maxTokens: 1500 });
  };

  return (
    <div className="page">
      <header className="page-head row">
        <div><p className="eyebrow">Insights</p><h1>What's working for you.</h1>
          <p className="sub">Drop in screenshots of your post insights. Kova reads the numbers, spots your patterns and feeds your best posts back into every draft.</p></div>
        <div className="head-actions"><Button variant="primary" icon="image" onClick={() => setImporting(true)}>Import screenshots</Button></div>
      </header>

      {posted.length === 0 ? (
        <Empty icon="chart" mood="wow" title="No posts yet" body="Mark posts as posted, then drop in screenshots of their insights — your patterns show up here." action={<div className="row-gap"><Button variant="primary" icon="image" onClick={() => setImporting(true)}>Import screenshots</Button><Button onClick={() => nav({ view: 'pipeline' })}>Go to Pipeline</Button></div>} />
      ) : <>
        <section className="kpis">
          <div className="kpi"><span>Total views</span><b>{fmtNum(s.total)}</b><small>{measured.length} of {posted.length} posts logged</small></div>
          <div className="kpi"><span>Average views</span><b>{fmtNum(s.avg)}</b><small>per logged post</small></div>
          <div className="kpi"><span>Engagement</span><b>{(s.avgEng * 100).toFixed(1)}%</b><small>likes + comments + shares + saves ÷ views</small></div>
          <div className="kpi"><span>New followers</span><b>{fmtNum(s.follows)}</b><small>from logged posts</small></div>
        </section>

        <div className="insight-grid">
          <section className="panel pad">
            <h3>Consistency <span className="meta">posts per week · last 12 weeks · goal {goal}</span></h3>
            <div className="weeks" role="table" aria-label="Posts per week">
              <span className="goal-line" style={{ bottom: `${(goal / weekMax) * 100}%` }}><em>goal</em></span>
              {s.weeks.map((w, i) => (
                <div key={i} className="week" role="row" tabIndex={0}>
                  <span className={cx('week-bar', w.n >= goal && 'hit')} style={{ height: `${(w.n / weekMax) * 100}%` }} />
                  <span className="hover-tip">Week of {new Date(w.from).toLocaleDateString([], { month: 'short', day: 'numeric' })}: <b>{w.n}</b> post{w.n === 1 ? '' : 's'}</span>
                </div>
              ))}
            </div>
            <div className="weeks-axis"><span>{new Date(s.weeks[0].from).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span><span>This week</span></div>
            <div className="weeks-sum">
              <div><b>{s.weeks.filter(w => w.n >= goal).length}<small className="muted">/12</small></b><span>weeks on goal</span></div>
              <div><b>{Math.max(...s.weeks.map(w => w.n))}</b><span>best week</span></div>
              <div><b>{(s.weeks.reduce((a, w) => a + w.n, 0) / 12).toFixed(1)}</b><span>avg per week</span></div>
            </div>
          </section>

          <section className="panel pad">
            <h3>Average views by format</h3>
            {s.byFormat.length ? <BarList rows={s.byFormat} unit="avg views" /> : <p className="muted small">Log views on posted cards to compare formats.</p>}
            {s.byPillar.length > 0 && <><h3 style={{ marginTop: 22 }}>By pillar</h3><BarList rows={s.byPillar} unit="avg views" /></>}
          </section>
        </div>

        <section className="panel">
          <div className="table-head"><h3>Top posts</h3>
            <div className="segmented"><button className={cx(sort === 'views' && 'on')} onClick={() => setSort('views')}>Views</button><button className={cx(sort === 'eng' && 'on')} onClick={() => setSort('eng')}>Engagement</button></div></div>
          {top.length === 0 ? <p className="muted pad">No numbers logged yet. Open a posted card and fill in its results.</p> : (
            <table className="data-table">
              <thead><tr><th>Post</th><th>Format</th><th className="num">Views</th><th className="num">Saves</th><th className="num">Eng.</th></tr></thead>
              <tbody>{top.map(c => (
                <tr key={c.id} onClick={() => nav({ view: 'card', id: c.id, step: 'publish' })}>
                  <td><b>{c.title}</b>{c.hooks?.chosen && <small>“{c.hooks.chosen}”</small>}</td>
                  <td className="muted">{FORMATS.find(f => f.id === c.format)!.label}</td>
                  <td className="num">{fmtNum(c.results!.views || 0)}</td>
                  <td className="num">{c.results!.saves !== undefined ? fmtNum(c.results!.saves) : '—'}</td>
                  <td className="num">{(eng(c) * 100).toFixed(1)}%</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {posted.length > measured.length && (
            <div className="unlogged"><Icon name="info" size={14} /><span>{posted.length - measured.length} posted card{posted.length - measured.length > 1 ? 's have' : ' has'} no numbers yet.</span>
              <Button size="sm" variant="subtle" icon="image" onClick={() => setImporting(true)}>Import screenshots</Button></div>
          )}
        </section>

        <section className="panel pad strategist">
          <div className="step-head"><div><h3><Icon name="sparkle" size={16} /> Your strategist</h3><p className="sub small">Reads your numbers and tells you what to double down on — plus 5 next posts.</p></div>
            {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button> : <Button variant="primary" icon="sparkle" disabled={measured.length < 2} onClick={analyse}>{gen.text ? 'Analyse again' : 'Analyse my posts'}</Button>}</div>
          {measured.length < 2 && <p className="muted small">Log results on at least 2 posts to unlock this.</p>}
          <ErrorNote text={gen.error} onSettings={() => nav({ view: 'settings' })} />
          {gen.busy && !gen.text && <div className="thinking"><Spinner /> Reading your numbers…</div>}
          {gen.text && <><Markdown text={gen.text} streaming={gen.busy} />{!gen.busy && <div style={{ marginTop: 12 }}><CopyButton text={gen.text} /></div>}</>}
        </section>
      </>}
      {importing && <BulkImport close={() => setImporting(false)} />}
    </div>
  );
}
