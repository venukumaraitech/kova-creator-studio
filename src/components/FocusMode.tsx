import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import { scriptPrompt } from '../lib/prompts';
import { FORMATS } from '../lib/types';
import { Mascot, type Mood } from './Mascot';
import { Button, Segmented } from './ui';
import { fmtDuration, speakSeconds, wordCount } from '../lib/util';

const LINES = {
  idle: ['Ready when you are.', 'One post. No tabs. Just you.', 'Start the timer, I\'ll guard the door.'],
  run: ['You\'re in the zone 🔥', 'Keep going, this is good.', 'Don\'t edit yet, just write.', 'Short sentences. Say it out loud.'],
  pause: ['Quick breather. Back soon?', 'Paused. Water break 💧'],
};
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

/** Distraction-free writing: one post, one timer, nothing else on screen. */
export function FocusMode({ cardId, close }: { cardId: string; close(): void }) {
  const { data, updateCard } = useStore();
  const card = data.cards.find(c => c.id === cardId);
  const gen = useGenerate();
  const [mins, setMins] = useState<'15' | '25' | '45'>('25');
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [line, setLine] = useState(pick(LINES.idle));
  const startWords = useRef(wordCount(card?.script));
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (!running) setLeft(+mins * 60); }, [mins]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft(l => {
      if (l <= 1) {
        clearInterval(t); setRunning(false); setDone(true);
        window.kova.notify({ title: 'Focus session done 🎉', body: `${mins} minutes on “${card?.title ?? 'your post'}”. Take a break.` });
        return 0;
      }
      return l - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setLine(pick(running ? LINES.run : left < +mins * 60 ? LINES.pause : LINES.idle)), 14000); return () => clearInterval(t); }, [running, left, mins]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !gen.busy) close();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); setRunning(r => !r); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { ta.current?.focus(); }, []);

  if (!card) return null;
  const f = FORMATS.find(x => x.id === card.format)!;
  const text = gen.busy ? gen.text : card.script || '';
  const words = wordCount(text);
  const pct = Math.min(100, (words / f.words) * 100);
  const wrote = Math.max(0, words - startWords.current);
  const mood: Mood = done ? 'party' : gen.busy ? 'think' : running ? 'focus' : 'happy';
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');

  const draft = async () => {
    const out = await gen.run(scriptPrompt(data.profile, card), { job: 'write', maxTokens: card.format === 'yt10' ? 3500 : 1400 });
    if (out) updateCard(card.id, c => ({ script: out, scriptVersions: c.script ? [{ text: c.script, at: Date.now(), label: 'Before focus draft' }, ...(c.scriptVersions || [])].slice(0, 20) : c.scriptVersions }));
  };

  return (
    <div className="focusmode" role="dialog" aria-label="Focus mode">
      <header className="fm-top">
        <Button icon="arrowLeft" onClick={close} title="Leave focus (Esc)">Leave</Button>
        <h3>{card.title}</h3>
        {!running && left === +mins * 60 && <Segmented value={mins} onChange={v => setMins(v as '15' | '25' | '45')} options={[{ id: '15', label: '15m' }, { id: '25', label: '25m' }, { id: '45', label: '45m' }]} />}
        <span className={`fm-timer ${running ? 'running' : ''}`}>{mm}:{ss}</span>
        <Button variant="primary" icon={running ? 'stop' : 'play'} onClick={() => { setDone(false); if (left === 0) setLeft(+mins * 60); setRunning(r => !r); setLine(pick(running ? LINES.pause : LINES.run)); }}>
          {running ? 'Pause' : left < +mins * 60 && left > 0 ? 'Resume' : 'Start focus'}
        </Button>
      </header>
      <div className="fm-body">
        <div className="fm-col">
          {card.hooks?.chosen && <div className="fm-hook"><small>Your hook</small>{card.hooks.chosen}</div>}
          <textarea ref={ta} className="fm-editor" value={text} readOnly={gen.busy} spellCheck
            onChange={e => updateCard(card.id, { script: e.target.value })}
            placeholder={`Write your ${f.label.toLowerCase()} script here.\n\nSay it out loud as you type. Short lines. One idea per line.`} />
          {!card.script && !gen.busy && <Button icon="sparkle" onClick={draft}>Stuck? Let your Writer draft it</Button>}
        </div>
        <aside className="fm-side">
          <div className="fm-speech">{done ? `${mins} minutes done! You wrote ${wrote} words.` : gen.busy ? 'Drafting… you edit after.' : line}</div>
          <Mascot mood={mood} size={150} />
        </aside>
      </div>
      <footer className="fm-bottom">
        <span className="meta">{words} / ~{f.words} words · {fmtDuration(speakSeconds(text))} spoken</span>
        <div className="fm-progress" aria-label="Length progress"><span style={{ width: `${pct}%` }} /></div>
        <span className="meta">{pct >= 100 ? 'Length hit ✓' : `${Math.max(0, f.words - words)} to go`}</span>
      </footer>
      {done && (
        <div className="fm-done" onClick={() => setDone(false)}>
          <div>
            <Mascot mood="party" size={130} />
            <h2>Session done!</h2>
            <p>{wrote} new words on “{card.title}”. Stretch, drink water, then go again or call it.</p>
            <div className="row-gap"><Button onClick={() => { setDone(false); setLeft(+mins * 60); setRunning(true); }}>Another round</Button><Button variant="primary" onClick={close}>Back to the post</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}
