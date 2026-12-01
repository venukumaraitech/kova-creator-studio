import { useStore } from '../lib/store';
import { PILLAR_COLORS, PLATFORMS, type LangPreset } from '../lib/types';
import { useState } from 'react';
import { Button } from '../components/ui';
import { uid } from '../lib/util';
import { Field } from '../components/ui';
import { Icon } from '../components/Icon';
import { cx, wordCount } from '../lib/util';

const PILLAR_SUGGESTIONS = ['Tutorials', 'Tool reviews', 'My story', 'Hot takes', 'Career tips', 'Behind the scenes', 'Myth-busting'];

const LANGS: { id: LangPreset; label: string; sample: string }[] = [
  { id: 'English', label: 'English', sample: 'I use these 3 AI tools every day.' },
  { id: 'Hinglish', label: 'Hinglish', sample: 'Ye 3 AI tools main daily use karta hoon.' },
  { id: 'Tenglish', label: 'Tenglish', sample: 'Ee 3 AI tools nenu daily use chestha.' },
  { id: 'Tanglish', label: 'Tanglish', sample: 'Indha 3 AI tools naan daily use panren.' },
  { id: 'Custom', label: 'Other', sample: '' },
];

export function StyleEditor({ compact }: { compact?: boolean }) {
  const { data, setProfile } = useStore();
  const st = data.profile.style;
  const set = (patch: Partial<typeof st>) => setProfile({ style: { ...st, ...patch } });
  return (
    <div className="form">
      <Field label="Language">
        <div className="lang-grid">
          {LANGS.map(l => (
            <button key={l.id} type="button" className={cx('lang-card', st.lang === l.id && 'on')} onClick={() => set({ lang: l.id })}>
              <b>{l.label}</b>{l.sample && <small>“{l.sample}”</small>}{!l.sample && <small>Type any language below</small>}
            </button>
          ))}
        </div>
      </Field>
      {st.lang === 'Custom' && <Field label="Which language or mix?"><input className="input" value={data.profile.language} onChange={e => setProfile({ language: e.target.value })} placeholder="e.g. Kanglish (Kannada + English), Malayalam, Marathi…" /></Field>}
      {!compact && <>
        <div className="form-row">
          <Field label="Emojis">
            <div className="segmented">{(['none', 'some', 'lots'] as const).map(v => <button key={v} type="button" className={cx(st.emoji === v && 'on')} onClick={() => set({ emoji: v })}>{{ none: 'None', some: 'A few', lots: 'Lots 🔥' }[v]}</button>)}</div>
          </Field>
          <Field label="How bold?">
            <div className="segmented">{(['safe', 'bold', 'spicy'] as const).map(v => <button key={v} type="button" className={cx(st.spice === v && 'on')} onClick={() => set({ spice: v })}>{{ safe: 'Safe', bold: 'Bold', spicy: 'Spicy 🌶️' }[v]}</button>)}</div>
          </Field>
        </div>
        <Field label="House rules" hint="Anything the AI must always do or never do. These win over everything else.">
          <textarea className="input" rows={4} value={st.rules} onChange={e => set({ rules: e.target.value })}
            placeholder={'Always end with a question for comments.\nNever say "game-changer".\nMention my free Notion template when it fits.'} />
        </Field>
      </>}
    </div>
  );
}

export function PillarsEditor() {
  const { data, setProfile, updateCard } = useStore();
  const pillars = data.profile.pillars;
  const [name, setName] = useState('');
  const add = (n: string) => {
    const v = n.trim(); if (!v || pillars.some(p => p.name.toLowerCase() === v.toLowerCase()) || pillars.length >= 7) return;
    setProfile({ pillars: [...pillars, { id: uid(), name: v, color: PILLAR_COLORS.find(c => !pillars.some(p => p.color === c)) || PILLAR_COLORS[pillars.length % PILLAR_COLORS.length] }] });
    setName('');
  };
  const rename = (id: string, v: string) => {
    const old = pillars.find(p => p.id === id)!.name;
    setProfile({ pillars: pillars.map(p => (p.id === id ? { ...p, name: v } : p)) });
    data.cards.filter(c => c.pillar === old).forEach(c => updateCard(c.id, { pillar: v }));
  };
  return (
    <div className="pillars">
      {pillars.map(p => (
        <div key={p.id} className="pillar-row">
          <i style={{ background: p.color }} />
          <input className="input" value={p.name} onChange={e => rename(p.id, e.target.value)} />
          <span className="meta">{data.cards.filter(c => c.pillar === p.name).length} posts</span>
          <Button size="sm" icon="x" title="Remove" onClick={() => setProfile({ pillars: pillars.filter(x => x.id !== p.id) })} />
        </div>
      ))}
      {pillars.length < 7 && (
        <div className="key-row">
          <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Add a pillar, e.g. Tool reviews" onKeyDown={e => e.key === 'Enter' && add(name)} />
          <Button onClick={() => add(name)} disabled={!name.trim()}>Add</Button>
        </div>
      )}
      {pillars.length === 0 && <div className="chips">{PILLAR_SUGGESTIONS.map(s => <button key={s} className="chip" onClick={() => add(s)}>+ {s}</button>)}</div>}
    </div>
  );
}

export function ProfileForm({ compact }: { compact?: boolean }) {
  const { data, setProfile } = useStore();
  const p = data.profile;
  return (
    <div className="form">
      <div className="form-row">
        <Field label="Your name"><input className="input" value={p.name} onChange={e => setProfile({ name: e.target.value })} placeholder="Venu" /></Field>
        <Field label="Handle"><input className="input" value={p.handle} onChange={e => setProfile({ handle: e.target.value })} placeholder="@yourhandle" /></Field>
      </div>
      <Field label="Niche" hint="Be specific. “AI tools for college students” beats “tech”.">
        <input className="input" value={p.niche} onChange={e => setProfile({ niche: e.target.value })} placeholder="AI and coding tools for students" />
      </Field>
      <Field label="Who watches you?" hint="Age, situation, what they struggle with, what they want.">
        <textarea className="input" rows={2} value={p.audience} onChange={e => setProfile({ audience: e.target.value })} placeholder="Engineering students in India, 18–24, want to land internships and learn faster with AI" />
      </Field>
      <Field label="Your tone of voice">
        <textarea className="input" rows={2} value={p.tone} onChange={e => setProfile({ tone: e.target.value })} placeholder="Friendly senior-student energy. Direct, a bit funny, zero jargon. Talks like a friend, not a teacher." />
      </Field>
      {!compact && <>
        <div className="form-row">
          <Field label="Phrases you use"><input className="input" value={p.doSay} onChange={e => setProfile({ doSay: e.target.value })} placeholder="“Here's the thing”, “trust me on this”" /></Field>
          <Field label="Never say"><input className="input" value={p.dontSay} onChange={e => setProfile({ dontSay: e.target.value })} placeholder="“Hey guys”, “smash that like button”" /></Field>
        </div>
        <div className="form-row">
          <Field label="Posts per week goal"><input className="input" type="number" min={1} max={21} value={p.weeklyGoal} onChange={e => setProfile({ weeklyGoal: Math.max(1, +e.target.value || 1) })} /></Field>
          <Field label="Usual posting time" hint="Used when Kova plans your week"><input className="input" type="time" value={p.postTime} onChange={e => setProfile({ postTime: e.target.value || '18:00' })} /></Field>
        </div>
      </>}
      <Field label="Where you post">
        <div className="chips">{PLATFORMS.map(pl => (
          <button key={pl.id} type="button" className={cx('chip', p.platforms.includes(pl.id) && 'on')}
            onClick={() => setProfile({ platforms: p.platforms.includes(pl.id) ? p.platforms.filter(x => x !== pl.id) : [...p.platforms, pl.id] })}>{pl.label}</button>
        ))}</div>
      </Field>
    </div>
  );
}

export function PastScripts() {
  const { data, setProfile } = useStore();
  const scripts = data.profile.pastScripts;
  return (
    <div className="scripts">
      {scripts.map((s, i) => (
        <Field key={i} label={`Past script ${i + 1}`} hint={s.trim() ? `${wordCount(s)} words` : 'Paste a script or transcript of a post that did well'}>
          <textarea className="input mono" rows={5} value={s} placeholder="Paste the full script here…"
            onChange={e => { const next = [...scripts]; next[i] = e.target.value; setProfile({ pastScripts: next }); }} />
        </Field>
      ))}
    </div>
  );
}

export function ProfileView() {
  const { data } = useStore();
  const p = data.profile;
  const fields = [p.name, p.niche, p.audience, p.tone, p.doSay || p.dontSay];
  const scriptCount = p.pastScripts.filter(s => s.trim()).length;
  const score = Math.round(((fields.filter(Boolean).length / fields.length) * 0.6 + (scriptCount / 3) * 0.4) * 100);
  return (
    <div className="page narrow">
      <header className="page-head">
        <p className="eyebrow">Creator profile</p>
        <h1>Teach it your voice.</h1>
        <p className="sub">Everything the AI writes starts from this page. The more real it is, the less you'll edit.</p>
      </header>
      <div className="voice-meter">
        <div className="vm-bar"><span style={{ width: `${score}%` }} /></div>
        <div className="vm-text"><b>{score}% voice match</b>
          <span>{score < 50 ? 'Drafts will sound generic until you fill this in.' : score < 90 ? (scriptCount < 3 ? `Add ${3 - scriptCount} more past script${3 - scriptCount > 1 ? 's' : ''} for the biggest jump.` : 'Almost there.') : 'Drafts will sound like you.'}</span>
        </div>
      </div>
      <section className="panel pad"><h3>About you</h3><ProfileForm /></section>
      <section className="panel pad">
        <h3><Icon name="caption" size={16} /> Language & style</h3>
        <p className="sub small">How every hook, script and caption should sound.</p>
        <StyleEditor />
      </section>
      <section className="panel pad">
        <h3><Icon name="pillar" size={16} /> Content pillars</h3>
        <p className="sub small">The 3–5 themes your channel stands on. Tag posts with a pillar to keep your feed balanced and see which theme grows you fastest.</p>
        <PillarsEditor />
      </section>
      <section className="panel pad">
        <h3><Icon name="script" size={16} /> Your best scripts</h3>
        <p className="sub small">The AI copies the rhythm, sentence length and words from these. Use posts that performed well and sound most like you.</p>
        <PastScripts />
      </section>
    </div>
  );
}
