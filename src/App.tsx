import { useEffect, useMemo, useState } from 'react';
import { useStore } from './lib/store';
import { Icon, type IconName } from './components/Icon';
import { Kbd, useToast } from './components/ui';
import { cx } from './lib/util';
import { APP_NAME } from './lib/brand';
import { Today } from './views/Today';
import { Pipeline } from './views/Pipeline';
import { IdeaLab } from './views/IdeaLab';
import { CalendarView } from './views/Calendar';
import { LibraryView } from './views/Library';
import { InsightsView } from './views/Insights';
import { ProfileView } from './views/Profile';
import { SettingsView } from './views/Settings';
import { Studio } from './views/Studio';
import { Onboarding } from './views/Onboarding';
import { CommandPalette } from './components/CommandPalette';
import { Shortcuts } from './components/Shortcuts';
import { useReminders } from './lib/reminders';
import { useTheme } from './lib/theme';
import { useUpdate } from './lib/update';
import { Mascot } from './components/Mascot';
import { useModelList } from './components/AiTeam';

export type View = 'today' | 'pipeline' | 'ideas' | 'calendar' | 'library' | 'insights' | 'profile' | 'settings';
export type Route = { view: View } | { view: 'card'; id: string; step?: string };
export type Nav = (r: Route) => void;

const NAV: { id: View; label: string; icon: IconName; group: 'create' | 'grow' }[] = [
  { id: 'today', label: 'Today', icon: 'home', group: 'create' },
  { id: 'pipeline', label: 'Pipeline', icon: 'board', group: 'create' },
  { id: 'ideas', label: 'Idea Lab', icon: 'bulb', group: 'create' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar', group: 'create' },
  { id: 'library', label: 'Swipe file', icon: 'star', group: 'grow' },
  { id: 'insights', label: 'Insights', icon: 'chart', group: 'grow' },
];

export function App() {
  const { data, ready, keyStatus, addCard, addLib, setLastVersion } = useStore();
  const update = useUpdate();
  useModelList(); // keep the live NVIDIA model list fresh
  const toast = useToast();
  const [route, setRoute] = useState<Route>({ view: 'today' });
  const [history, setHistory] = useState<Route[]>([]);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const nav: Nav = r => { setHistory(h => [...h.slice(-20), route]); setRoute(r); };
  const back = () => { const prev = history[history.length - 1]; if (prev) { setHistory(h => h.slice(0, -1)); setRoute(prev); } else setRoute({ view: 'pipeline' }); };

  useReminders();
  useTheme(data.settings.theme);

  // items captured from the global quick-capture window
  useEffect(() => window.kova.onCapture(item => {
    if (item.kind === 'hook') addLib({ kind: 'hook', text: item.text });
    else addCard({ title: item.text });
    toast(item.kind === 'hook' ? 'Hook saved to swipe file' : 'Idea captured', item.kind === 'hook' ? undefined : { label: 'View', run: () => nav({ view: 'pipeline' }) });
  }));
  useEffect(() => { window.kova.setQuickCapture(data.settings.quickCapture); }, [data.settings.quickCapture]);
  // "What's new" after an update
  useEffect(() => {
    if (!ready || !update.current) return;
    if (data.lastVersion && data.lastVersion !== update.current) toast(`Updated to Kova Studio ${update.current}`, { label: "What's new", run: () => window.kova.openExternal(`https://github.com/venukumaraitech/kova-creator-studio/releases/tag/v${update.current}`) });
    if (data.lastVersion !== update.current) setLastVersion(update.current);
  }, [ready, update.current]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p); }
      else if (mod && /^[1-6]$/.test(e.key)) { e.preventDefault(); nav({ view: NAV[+e.key - 1].id }); }
      else if (mod && e.key === ',') { e.preventDefault(); nav({ view: 'settings' }); }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); const c = addCard({ title: 'Untitled idea' }); nav({ view: 'card', id: c.id, step: 'research' }); }
      else if (!typing && e.key === '?') { e.preventDefault(); setHelp(h => !h); }
      else if (!typing && e.key === 'Escape' && route.view === 'card' && !document.querySelector('.prompter, .overlay, .menu')) back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const counts = useMemo(() => ({
    active: data.cards.filter(c => c.column !== 'posted').length,
    upcoming: data.cards.filter(c => c.scheduledAt && c.scheduledAt > Date.now() && c.column !== 'posted').length,
    unlogged: data.cards.filter(c => c.column === 'posted' && !c.results?.views && c.postedAt && Date.now() - c.postedAt > 2 * 86400e3).length,
  }), [data.cards]);

  if (!ready) return <div className="boot"><Mascot mood="happy" size={120} /></div>;
  if (!data.onboarded) return <Onboarding />;

  const current = route.view === 'card' ? 'pipeline' : route.view;
  const mac = window.kova.platform === 'darwin';
  const initials = (data.profile.name || 'You').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const needsKey = !keyStatus.ai && !/localhost|127\.0\.0\.1/.test(data.settings.baseUrl);
  const badge = (id: View) => (id === 'pipeline' ? counts.active : id === 'calendar' ? counts.upcoming : id === 'insights' ? counts.unlogged : 0);

  return (
    <div className={cx('shell', mac && 'mac')}>
      <div className="titlebar">
        <div className="titlebar-center">
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Icon name="search" size={14} /><span>Search, jump, or type a new idea…</span><Kbd>{mac ? '⌘' : 'Ctrl'} K</Kbd>
          </button>
        </div>
      </div>
      <aside className="sidebar">
        <div className="brand"><Mascot mood="happy" size={44} /><span>{APP_NAME}</span></div>
        <button className="new-post" onClick={() => { const c = addCard({ title: 'Untitled idea' }); nav({ view: 'card', id: c.id, step: 'research' }); }}>
          <Icon name="plus" size={15} /><span>New post</span><Kbd>{mac ? '⌘' : 'Ctrl'} N</Kbd>
        </button>
        <nav>
          {(['create', 'grow'] as const).map(g => (
            <div key={g} className="nav-group">
              <span className="nav-label">{g === 'create' ? 'Create' : 'Grow'}</span>
              {NAV.filter(n => n.group === g).map(n => (
                <button key={n.id} className={cx('nav-item', current === n.id && 'on')} onClick={() => nav({ view: n.id })}>
                  <Icon name={n.icon} size={17} /><span>{n.label}</span>
                  {badge(n.id) > 0 && <em className={cx(n.id === 'insights' && 'attn')}>{badge(n.id)}</em>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          {(update.state === 'ready' || update.state === 'available' || update.state === 'downloading') && (
            <button className={cx('update-pill', update.state)} onClick={() => (update.state === 'downloading' ? nav({ view: 'settings' }) : update.install())}>
              <Icon name={update.state === 'downloading' ? 'download' : 'refresh'} size={15} />
              <div>
                <b>{update.state === 'ready' ? 'Restart to update' : update.state === 'available' ? `Version ${update.version} is out` : `Downloading ${update.version}`}</b>
                <span>{update.state === 'ready' ? `Kova Studio ${update.version} is ready` : update.state === 'available' ? 'Click to download' : `${update.percent ?? 0}%`}</span>
              </div>
              {update.state === 'downloading' && <i className="update-bar" style={{ width: `${update.percent ?? 0}%` }} />}
            </button>
          )}
          {needsKey && (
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
          <button className="help-link" onClick={() => setHelp(true)}><Icon name="keyboard" size={14} />Shortcuts<Kbd>?</Kbd></button>
        </div>
      </aside>
      <main className="main" key={route.view === 'card' ? route.id : route.view}>
        {route.view === 'today' && <Today nav={nav} />}
        {route.view === 'pipeline' && <Pipeline nav={nav} />}
        {route.view === 'ideas' && <IdeaLab nav={nav} />}
        {route.view === 'calendar' && <CalendarView nav={nav} />}
        {route.view === 'library' && <LibraryView nav={nav} />}
        {route.view === 'insights' && <InsightsView nav={nav} />}
        {route.view === 'profile' && <ProfileView />}
        {route.view === 'settings' && <SettingsView />}
        {route.view === 'card' && <Studio id={route.id} initialStep={route.step} nav={nav} back={back} />}
      </main>
      {palette && <CommandPalette nav={nav} close={() => setPalette(false)} />}
      {help && <Shortcuts close={() => setHelp(false)} />}
    </div>
  );
}
