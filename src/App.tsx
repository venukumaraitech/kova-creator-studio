import { useEffect, useMemo, useState } from 'react';
import { useStore } from './lib/store';
import { Icon, type IconName } from './components/Icon';
import { Kbd } from './components/ui';
import { cx } from './lib/util';
import { APP_NAME } from './lib/brand';
import { Today } from './views/Today';
import { Pipeline } from './views/Pipeline';
import { IdeaLab } from './views/IdeaLab';
import { CalendarView } from './views/Calendar';
import { ProfileView } from './views/Profile';
import { SettingsView } from './views/Settings';
import { Studio } from './views/Studio';
import { Onboarding } from './views/Onboarding';
import { CommandPalette } from './components/CommandPalette';
import { useReminders } from './lib/reminders';

export type View = 'today' | 'pipeline' | 'ideas' | 'calendar' | 'profile' | 'settings';
export type Route = { view: View } | { view: 'card'; id: string; step?: string };
export type Nav = (r: Route) => void;

const NAV: { id: View; label: string; icon: IconName; key: string }[] = [
  { id: 'today', label: 'Today', icon: 'home', key: '1' },
  { id: 'pipeline', label: 'Pipeline', icon: 'board', key: '2' },
  { id: 'ideas', label: 'Idea Lab', icon: 'bulb', key: '3' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar', key: '4' },
];

export function App() {
  const { data, ready, keyStatus } = useStore();
  const [route, setRoute] = useState<Route>({ view: 'today' });
  const [history, setHistory] = useState<Route[]>([]);
  const [palette, setPalette] = useState(false);
  const nav: Nav = r => { setHistory(h => [...h.slice(-20), route]); setRoute(r); };
  const back = () => { const prev = history[history.length - 1]; if (prev) { setHistory(h => h.slice(0, -1)); setRoute(prev); } else setRoute({ view: 'pipeline' }); };

  useReminders(nav);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p); }
      if (mod && /^[1-4]$/.test(e.key)) { e.preventDefault(); nav({ view: NAV[+e.key - 1].id }); }
      if (mod && e.key === ',') { e.preventDefault(); nav({ view: 'settings' }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const counts = useMemo(() => ({
    active: data.cards.filter(c => c.column !== 'posted').length,
    upcoming: data.cards.filter(c => c.scheduledAt && c.scheduledAt > Date.now() && c.column !== 'posted').length,
  }), [data.cards]);

  if (!ready) return <div className="boot"><div className="logo-mark big" /></div>;
  if (!data.onboarded) return <Onboarding />;

  const current = route.view === 'card' ? 'pipeline' : route.view;
  const mac = window.kova.platform === 'darwin';
  const initials = (data.profile.name || 'You').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className={cx('shell', mac && 'mac')}>
      <div className="titlebar">
        <div className="titlebar-center">
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Icon name="search" size={14} /><span>Search or jump to…</span><Kbd>{mac ? '⌘' : 'Ctrl'} K</Kbd>
          </button>
        </div>
      </div>
      <aside className="sidebar">
        <div className="brand"><div className="logo-mark" /><span>{APP_NAME}</span></div>
        <nav>
          {NAV.map(n => (
            <button key={n.id} className={cx('nav-item', current === n.id && 'on')} onClick={() => nav({ view: n.id })}>
              <Icon name={n.icon} size={17} /><span>{n.label}</span>
              {n.id === 'pipeline' && counts.active > 0 && <em>{counts.active}</em>}
              {n.id === 'calendar' && counts.upcoming > 0 && <em>{counts.upcoming}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          {!keyStatus.ai && !/localhost|127\.0\.0\.1/.test(data.settings.baseUrl) && (
            <button className="setup-nudge" onClick={() => nav({ view: 'settings' })}>
              <Icon name="key" size={15} /><div><b>Connect AI</b><span>Add your free NVIDIA key</span></div>
            </button>
          )}
          <button className={cx('nav-item', current === 'profile' && 'on')} onClick={() => nav({ view: 'profile' })}>
            <span className="avatar">{initials}</span><span>Creator profile</span>
          </button>
          <button className={cx('nav-item', current === 'settings' && 'on')} onClick={() => nav({ view: 'settings' })}>
            <Icon name="settings" size={17} /><span>Settings</span>
          </button>
        </div>
      </aside>
      <main className="main" key={route.view === 'card' ? route.id : route.view}>
        {route.view === 'today' && <Today nav={nav} />}
        {route.view === 'pipeline' && <Pipeline nav={nav} />}
        {route.view === 'ideas' && <IdeaLab nav={nav} />}
        {route.view === 'calendar' && <CalendarView nav={nav} />}
        {route.view === 'profile' && <ProfileView />}
        {route.view === 'settings' && <SettingsView />}
        {route.view === 'card' && <Studio id={route.id} initialStep={route.step} nav={nav} back={back} />}
      </main>
      {palette && <CommandPalette nav={nav} close={() => setPalette(false)} />}
    </div>
  );
}
