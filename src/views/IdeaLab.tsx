import { useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import { ideasPrompt, parseIdeas } from '../lib/prompts';
import { Icon } from '../components/Icon';
import { Button, ErrorNote, useToast } from '../components/ui';
import type { Nav } from '../App';
import { cx } from '../lib/util';
import { Mascot } from '../components/Mascot';

const SEEDS = ['Mistakes beginners make', 'Tools I actually use', 'A myth in my niche', 'What changed this month', 'My honest story', 'X vs Y'];

export function IdeaLab({ nav }: { nav: Nav }) {
  const { data, addCard } = useStore();
  const gen = useGenerate();
  const toast = useToast();
  const [seed, setSeed] = useState('');
  const [pillar, setPillar] = useState('');
  const [added, setAdded] = useState<Record<string, string>>({});
  const ideas = parseIdeas(gen.text);

  const go = () => {
    const recent = data.cards.filter(c => c.column === 'posted' || c.column === 'ready').slice(0, 15).map(c => c.title);
    setAdded({});
    gen.run(ideasPrompt(data.profile, recent, seed.trim(), pillar), { job: 'write', boost: 0.15 });
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Idea Lab</p>
        <h1>Never start from a blank page.</h1>
        <p className="sub">Ten angles built from your niche, your audience and what you've already posted. Keep the ones that make you want to hit record.</p>
      </header>
      <div className="lab-input">
        <Icon name="sparkle" size={18} className="ic-accent" />
        <input value={seed} onChange={e => setSeed(e.target.value)} onKeyDown={e => e.key === 'Enter' && !gen.busy && go()}
          placeholder={data.profile.niche ? `A theme, trend or question in ${data.profile.niche} (optional)` : 'A theme, trend or question (optional)'} />
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={go}>{ideas.length ? 'New batch' : 'Suggest ideas'}</Button>}
      </div>
      <div className="chips">
        {data.profile.pillars.length > 0 && <>
          {data.profile.pillars.map(p => <button key={p.id} className={cx('chip', pillar === p.name && 'on')} onClick={() => setPillar(x => (x === p.name ? '' : p.name))}><i className="dot" style={{ background: p.color }} />{p.name}</button>)}
          <span className="chip-sep" />
        </>}
        {SEEDS.map(s => <button key={s} className={cx('chip', seed === s && 'on')} onClick={() => setSeed(x => (x === s ? '' : s))}>{s}</button>)}
      </div>
      <ErrorNote text={gen.error} onSettings={() => nav({ view: 'settings' })} />

      {gen.busy && ideas.length === 0 && <div className="thinking big"><Mascot mood="think" size={64} /> Kovi is thinking about your audience…</div>}
      <div className="idea-grid">
        {ideas.map((i, k) => (
          <div key={k} className="idea" style={{ animationDelay: `${k * 40}ms` }}>
            <span className="angle">{i.angle || 'Idea'}</span>
            <b>{i.title}</b>
            {i.why && <p>{i.why}</p>}
            <div className="idea-actions">
              {added[i.title] ? (
                <Button size="sm" icon="arrowRight" onClick={() => nav({ view: 'card', id: added[i.title], step: 'research' })}>Open</Button>
              ) : (
                <>
                  <Button size="sm" variant="subtle" icon="plus" onClick={() => {
                    const c = addCard({ title: i.title, pillar: pillar || undefined, notes: [i.angle && `Angle: ${i.angle}`, i.why && `Why: ${i.why}`].filter(Boolean).join('\n') });
                    setAdded(a => ({ ...a, [i.title]: c.id })); toast('Added to Ideas');
                  }}>Keep</Button>
                  <Button size="sm" icon="arrowRight" onClick={() => {
                    const c = addCard({ title: i.title, pillar: pillar || undefined, notes: [i.angle && `Angle: ${i.angle}`, i.why && `Why: ${i.why}`].filter(Boolean).join('\n') });
                    nav({ view: 'card', id: c.id, step: 'research' });
                  }}>Start now</Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
