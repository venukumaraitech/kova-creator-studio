import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { cx } from '../lib/util';
import { Mascot } from './Mascot';

/** Tiny always-on-top window opened by Ctrl/⌘+Shift+Space from anywhere. */
export function QuickCapture() {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'idea' | 'hook'>('idea');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    document.documentElement.classList.add('capture-mode');
    const f = () => { ref.current?.focus(); ref.current?.select(); };
    f(); window.addEventListener('focus', f);
    return () => window.removeEventListener('focus', f);
  }, []);
  const submit = () => { if (!text.trim()) return; window.kova.submitCapture({ kind, text: text.trim() }); setText(''); };
  return (
    <div className="qc">
      <div className="qc-row">
        <Mascot mood="happy" size={40} />
        <input ref={ref} value={text} onChange={e => setText(e.target.value)} placeholder={kind === 'idea' ? 'Capture a post idea…' : 'Save a hook you just saw…'}
          onKeyDown={e => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') window.kova.closeCapture();
            if (e.key === 'Tab') { e.preventDefault(); setKind(k => (k === 'idea' ? 'hook' : 'idea')); }
          }} />
      </div>
      <div className="qc-foot">
        <button className={cx(kind === 'idea' && 'on')} onClick={() => setKind('idea')}><Icon name="bulb" size={12} />Post idea</button>
        <button className={cx(kind === 'hook' && 'on')} onClick={() => setKind('hook')}><Icon name="star" size={12} />Hook</button>
        <span>Tab to switch · Enter to save · Esc to close</span>
      </div>
    </div>
  );
}
