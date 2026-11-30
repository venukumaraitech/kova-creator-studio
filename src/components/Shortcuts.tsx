import { useEffect } from 'react';
import { Kbd } from './ui';

export function Shortcuts({ close }: { close(): void }) {
  const mod = window.kova.platform === 'darwin' ? '⌘' : 'Ctrl';
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === '?') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [close]);
  const groups: [string, [string[], string][]][] = [
    ['Anywhere', [
      [[mod, 'K'], 'Search, jump or create'],
      [[mod, 'N'], 'New post'],
      [[mod, '1–6'], 'Today, Pipeline, Idea Lab, Calendar, Swipe file, Insights'],
      [[mod, ','], 'Settings'],
      [[mod, 'Shift', 'Space'], 'Quick capture — works even when Kova is in the background'],
      [['?'], 'This list'],
    ]],
    ['In a post', [
      [['Alt', '↑ / ↓'], 'Previous / next step'],
      [['Esc'], 'Back'],
      [[mod, 'Enter'], 'Open new idea straight away (in quick add)'],
    ]],
    ['Teleprompter', [
      [['Space'], 'Start with countdown / pause'],
      [['↑ / ↓'], 'Faster / slower'],
      [['R'], 'Restart take'],
      [['N'], 'Next script (recording session)'],
    ]],
  ];
  return (
    <div className="overlay" onMouseDown={close}>
      <div className="shortcuts" onMouseDown={e => e.stopPropagation()}>
        <h2>Keyboard shortcuts</h2>
        {groups.map(([g, rows]) => (
          <section key={g}>
            <h4>{g}</h4>
            {rows.map(([keys, label]) => (
              <div key={label} className="sc-row"><span>{label}</span><span className="sc-keys">{keys.map(k => <Kbd key={k}>{k}</Kbd>)}</span></div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
