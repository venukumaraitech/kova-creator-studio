import { useState } from 'react';
import { useStore } from '../lib/store';
import { Button } from '../components/ui';
import { Icon } from '../components/Icon';
import { ProfileForm, PastScripts, PillarsEditor, StyleEditor } from './Profile';
import { KeySetup } from './Settings';
import { APP_NAME } from '../lib/brand';
import { cx } from '../lib/util';
import { Mascot } from '../components/Mascot';

const STEPS = ['Welcome', 'You', 'Your voice', 'AI'];

export function Onboarding() {
  const { data, finishOnboarding, addCard } = useStore();
  const [i, setI] = useState(0);
  const finish = () => {
    if (data.cards.length === 0) {
      addCard({ title: data.profile.niche ? `My #1 tip for ${data.profile.niche}` : 'My first post', notes: 'Your first card. Click it and follow the steps on the left.' });
    }
    finishOnboarding();
  };
  return (
    <div className="onboard">
      <div className="onboard-drag" />
      <div className="onboard-card">
        <div className="onboard-steps">{STEPS.map((s, k) => <span key={s} className={cx(k === i && 'on', k < i && 'done')}>{s}</span>)}</div>
        {i === 0 && (
          <div className="welcome">
            <Mascot mood="wave" size={150} />
            <h1>Welcome to {APP_NAME}</h1>
            <p className="sub">Go from idea to posted without the blank page: research with sources, hooks and scripts in your voice, captions for every platform, and reminders so nothing slips.</p>
            <div className="flow">
              {['Idea', 'Research', 'Hook', 'Script', 'Captions', 'Post'].map((s, k) => <span key={s}>{k > 0 && <Icon name="chevronRight" size={12} />}{s}</span>)}
            </div>
            <p className="muted small">Takes 3 minutes to set up. Everything stays on your computer.</p>
          </div>
        )}
        {i === 1 && <><h2>Tell it about you</h2><p className="sub">This is what makes drafts sound like you instead of generic AI.</p><ProfileForm compact /><StyleEditor compact />
          <div className="field"><span className="field-label">Content pillars <span className="meta">— optional, the 3–5 themes you post about</span></span><PillarsEditor /></div></>}
        {i === 2 && <><h2>Paste your best scripts</h2><p className="sub">Optional but powerful: 1–3 scripts or transcripts from posts that did well. You can add these later in your Creator profile.</p><PastScripts /></>}
        {i === 3 && <><h2>Connect the free AI</h2><p className="sub">{APP_NAME} uses NVIDIA's free AI models. You can skip this and add it later in Settings.</p><KeySetup /></>}
        <div className="onboard-foot">
          {i > 0 ? <Button onClick={() => setI(i - 1)}>Back</Button> : <span />}
          {i < STEPS.length - 1
            ? <Button variant="primary" size="lg" icon="arrowRight" onClick={() => setI(i + 1)}>{i === 0 ? 'Get started' : 'Continue'}</Button>
            : <Button variant="primary" size="lg" icon="check" onClick={finish}>Open my studio</Button>}
        </div>
      </div>
    </div>
  );
}
