import { useStore } from '../lib/store';
import { PLATFORMS } from '../lib/types';
import { Field } from '../components/ui';
import { Icon } from '../components/Icon';
import { cx, wordCount } from '../lib/util';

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
          <Field label="Language"><input className="input" value={p.language} onChange={e => setProfile({ language: e.target.value })} placeholder="English, or Hinglish" /></Field>
          <Field label="Posts per week goal"><input className="input" type="number" min={1} max={21} value={p.weeklyGoal} onChange={e => setProfile({ weeklyGoal: Math.max(1, +e.target.value || 1) })} /></Field>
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
        <h3><Icon name="script" size={16} /> Your best scripts</h3>
        <p className="sub small">The AI copies the rhythm, sentence length and words from these. Use posts that performed well and sound most like you.</p>
        <PastScripts />
      </section>
    </div>
  );
}
