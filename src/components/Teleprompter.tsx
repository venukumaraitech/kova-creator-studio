import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';
import { Icon } from './Icon';
import { cx } from '../lib/util';

const clean = (t: string) => t.split('\n').filter(l => !/^\s*\[(B-ROLL|CUT)/i.test(l)).join('\n')
  .replace(/\[ON SCREEN:[^\]]*\]/gi, '').replace(/\(src \d+\)/g, '').replace(/\n{3,}/g, '\n\n').trim();

/** Full-screen prompter. With several scripts it becomes a recording session: N / → next take. */
export function Teleprompter({ scripts, close, onDone }: { scripts: { title: string; text: string }[]; close(): void; onDone?(i: number): void }) {
  const [idx, setIdx] = useState(0);
  const [speed, setSpeed] = useState(() => Number(localStorage.getItem('kova.prompter.speed')) || 40);
  const [size, setSize] = useState(() => Number(localStorage.getItem('kova.prompter.size')) || 44);
  const [mirror, setMirror] = useState(false);
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { try { localStorage.setItem('kova.prompter.speed', String(speed)); localStorage.setItem('kova.prompter.size', String(size)); } catch { /* ignore */ } }, [speed, size]);
  useEffect(() => {
    if (!running) return;
    let last = performance.now(), raf = 0;
    const loop = (t: number) => { if (ref.current) ref.current.scrollTop += ((t - last) / 1000) * speed; last = t; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, speed]);
  useEffect(() => {
    if (count <= 0) return;
    const t = setTimeout(() => { if (count === 1) setRunning(true); setCount(c => c - 1); }, 800);
    return () => clearTimeout(t);
  }, [count]);

  const start = () => { if (running) setRunning(false); else setCount(3); };
  const go = (i: number) => { setRunning(false); setCount(0); setIdx(i); if (ref.current) ref.current.scrollTop = 0; };
  const next = () => { onDone?.(idx); if (idx < scripts.length - 1) go(idx + 1); else close(); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === ' ') { e.preventDefault(); start(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSpeed(s => Math.min(160, s + 5)); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setSpeed(s => Math.max(5, s - 5)); }
      else if (e.key === 'r' || e.key === 'R') go(idx);
      else if ((e.key === 'n' || e.key === 'ArrowRight') && scripts.length > 1) next();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const s = scripts[idx];
  return (
    <div className="prompter">
      {scripts.length > 1 && (
        <div className="prompter-top">
          <span className="meta">Take {idx + 1} of {scripts.length}</span>
          <b>{s.title}</b>
          <div className="prompter-dots">{scripts.map((_, i) => <button key={i} className={cx(i === idx && 'on', i < idx && 'done')} onClick={() => go(i)} />)}</div>
        </div>
      )}
      <div className="prompter-guide" />
      <div className={cx('prompter-text', mirror && 'mirror')} ref={ref} style={{ fontSize: size }}><div className="prompter-pad" />{clean(s.text)}<div className="prompter-pad" /></div>
      {count > 0 && <div className="countdown" key={count}>{count}</div>}
      <div className="prompter-bar">
        <Button variant="primary" icon={running ? 'stop' : 'play'} onClick={start}>{running ? 'Pause' : 'Start'}</Button>
        <Button icon="refresh" onClick={() => go(idx)} title="Restart (R)">Restart</Button>
        <label>Speed<input type="range" min={5} max={160} value={speed} onChange={e => setSpeed(+e.target.value)} /></label>
        <label>Size<input type="range" min={28} max={80} value={size} onChange={e => setSize(+e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={mirror} onChange={e => setMirror(e.target.checked)} />Mirror</label>
        <span className="meta">Space start/pause · ↑↓ speed · R restart{scripts.length > 1 ? ' · N next' : ''} · Esc close</span>
        {scripts.length > 1 && <Button variant="subtle" icon="check" onClick={next}>{idx < scripts.length - 1 ? 'Got it — next' : 'Finish'}</Button>}
        <Button icon="x" onClick={close} title="Close" />
      </div>
      <span className="sr-only"><Icon name="play" /></span>
    </div>
  );
}
