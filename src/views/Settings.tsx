import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { MODEL_PRESETS, VISION_PRESETS, NVIDIA_URL, defaultData, type AppData } from '../lib/types';
import { Button, Field, Spinner, Toggle, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { Markdown } from '../components/Markdown';
import { speak } from '../lib/reminders';
import { cx } from '../lib/util';
import { APP_NAME } from '../lib/brand';
import { useUpdate } from '../lib/update';
import { relDay } from '../lib/util';

export function KeySetup({ onDone }: { onDone?: () => void }) {
  const { data, setSettings, keyStatus, refreshKeys } = useStore();
  const [key, setKey] = useState('');
  const [state, setState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [err, setErr] = useState('');
  const s = data.settings;

  const save = async () => {
    if (key.trim()) await window.kova.setSecrets({ aiKey: key.trim() });
    await refreshKeys();
    setState('testing');
    const r = await window.kova.testAI({ baseUrl: s.baseUrl, model: s.model });
    setState(r.ok ? 'ok' : 'fail'); setErr(r.error || '');
    if (r.ok) { setKey(''); onDone?.(); }
  };

  return (
    <div className="form">
      <div className="steps-mini">
        <div><span>1</span><p>Open <a onClick={() => window.kova.openExternal('https://build.nvidia.com')}>build.nvidia.com</a> and sign in (free).</p></div>
        <div><span>2</span><p>Open any model, click <b>Get API Key</b>, and copy it. It starts with <code>nvapi-</code>.</p></div>
        <div><span>3</span><p>Paste it below. It's encrypted on this computer and only sent to the AI service.</p></div>
      </div>
      <Field label={keyStatus.ai ? 'API key (saved — paste a new one to replace)' : 'API key'}>
        <div className="key-row">
          <input className="input mono" type="password" value={key} onChange={e => setKey(e.target.value)} placeholder={keyStatus.ai ? '••••••••••••••••' : 'nvapi-…'} onKeyDown={e => e.key === 'Enter' && save()} />
          <Button variant="primary" onClick={save} disabled={state === 'testing' || (!key.trim() && !keyStatus.ai)}>{state === 'testing' ? <Spinner /> : key.trim() ? 'Save & test' : 'Test'}</Button>
        </div>
      </Field>
      {state === 'ok' && <p className="ok-note"><Icon name="check" size={14} /> Connected. You're ready to create.</p>}
      {state === 'fail' && <p className="err-note">Couldn't connect: {err || 'unknown error'}. Check the key and model.</p>}
      <Field label="Model" hint="All of these are free on NVIDIA's API (rate-limited). Llama 3.3 70B is the best writer.">
        <div className="model-list">
          {MODEL_PRESETS.map(m => (
            <button key={m.id} type="button" className={cx('model', s.model === m.id && 'on')} onClick={() => setSettings({ model: m.id })}>
              <b>{m.label}</b><small>{m.note}</small>
            </button>
          ))}
        </div>
      </Field>
    </div>
  );
}

export function SettingsView() {
  const { data, setSettings, keyStatus, refreshKeys, replaceAll } = useStore();
  const toast = useToast();
  const s = data.settings;
  const [info, setInfo] = useState<{ version: string; dataDir: string } | null>(null);
  const [searchKey, setSearchKey] = useState('');
  useEffect(() => { window.kova.info().then(setInfo); }, []);

  return (
    <div className="page narrow">
      <header className="page-head"><p className="eyebrow">Settings</p><h1>Make it yours.</h1></header>

      <section className="panel pad">
        <h3><Icon name="sparkle" size={16} /> AI</h3>
        <KeySetup />
        <details className="advanced">
          <summary>Advanced</summary>
          <div className="form">
            <Field label="API base URL" hint="Any OpenAI-compatible API works — e.g. a local Ollama at http://localhost:11434/v1">
              <div className="key-row">
                <input className="input mono" value={s.baseUrl} onChange={e => setSettings({ baseUrl: e.target.value })} />
                <Button onClick={() => setSettings({ baseUrl: NVIDIA_URL })}>Reset</Button>
              </div>
            </Field>
            <Field label="Screenshot reading model" hint="Reads numbers from insights screenshots. Needs a model that understands images.">
              <div className="model-list">
                {VISION_PRESETS.map(m => (
                  <button key={m.id} type="button" className={cx('model', s.visionModel === m.id && 'on')} onClick={() => setSettings({ visionModel: m.id })}><b>{m.label}</b><small>{m.note}</small></button>
                ))}
              </div>
            </Field>
            <Field label="Custom model ID"><input className="input mono" value={s.model} onChange={e => setSettings({ model: e.target.value })} /></Field>
            <Field label={`Creativity: ${s.temperature.toFixed(2)}`} hint="Lower is safer and more factual; higher is bolder.">
              <input type="range" min={0.2} max={1.2} step={0.05} value={s.temperature} onChange={e => setSettings({ temperature: +e.target.value })} />
            </Field>
          </div>
        </details>
      </section>

      <section className="panel pad">
        <h3><Icon name="globe" size={16} /> Research</h3>
        <p className="sub small">Free web search works out of the box. For more reliable results, add a Tavily key (free tier: 1,000 searches a month).</p>
        <div className="form">
          <Field label="Search provider">
            <div className="segmented">
              <button className={cx(s.searchProvider === 'duckduckgo' && 'on')} onClick={() => setSettings({ searchProvider: 'duckduckgo' })}>Free (DuckDuckGo)</button>
              <button className={cx(s.searchProvider === 'tavily' && 'on')} onClick={() => setSettings({ searchProvider: 'tavily' })}>Tavily</button>
            </div>
          </Field>
          {s.searchProvider === 'tavily' && (
            <Field label={keyStatus.search ? 'Tavily key (saved)' : 'Tavily key'} hint="Get one at tavily.com">
              <div className="key-row">
                <input className="input mono" type="password" value={searchKey} onChange={e => setSearchKey(e.target.value)} placeholder="tvly-…" />
                <Button variant="primary" disabled={!searchKey.trim()} onClick={async () => { await window.kova.setSecrets({ searchKey: searchKey.trim() }); setSearchKey(''); await refreshKeys(); toast('Search key saved'); }}>Save</Button>
              </div>
            </Field>
          )}
        </div>
      </section>

      <section className="panel pad">
        <h3><Icon name="sun" size={16} /> Appearance & capture</h3>
        <div className="setting-row"><div><b>Theme</b><span>Dark is easier on the eyes for late-night editing.</span></div>
          <div className="segmented">{(['dark', 'light', 'system'] as const).map(t => <button key={t} className={cx(s.theme === t && 'on')} onClick={() => setSettings({ theme: t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div></div>
        <div className="setting-row"><div><b>Quick capture</b><span>Press <kbd className="kbd">{window.kova.platform === 'darwin' ? '⌘' : 'Ctrl'} Shift Space</kbd> anywhere — even in another app — to save an idea or hook.</span></div>
          <Toggle label="Quick capture" on={s.quickCapture} onChange={v => setSettings({ quickCapture: v })} /></div>
      </section>

      <section className="panel pad">
        <h3><Icon name="bell" size={16} /> Reminders</h3>
        <div className="setting-row"><div><b>Posting reminders</b><span>A notification the day before and at posting time.</span></div><Toggle label="Posting reminders" on={s.reminders} onChange={v => setSettings({ reminders: v })} /></div>
        <div className="setting-row"><div><b>Spoken reminders</b><span>Say it out loud, so you notice even when you're not looking.</span></div>
          <div className="row-gap"><Button size="sm" icon="volume" onClick={() => speak(`${data.profile.name.split(' ')[0] || 'Hey'}, tomorrow's reel is ready.`)}>Preview</Button><Toggle label="Spoken reminders" on={s.voice} onChange={v => setSettings({ voice: v })} /></div></div>
      </section>

      <section className="panel pad">
        <h3><Icon name="download" size={16} /> Your data</h3>
        <p className="sub small">Everything is stored only on this computer{keyStatus.encrypted ? ', and your keys are encrypted by your operating system' : ''}. A daily backup is kept automatically for 14 days.</p>
        <div className="row-gap wrap">
          <Button icon="download" onClick={async () => { if (await window.kova.backupAll(JSON.stringify(data, null, 1))) toast('Backup saved'); }}>Export backup</Button>
          <Button onClick={async () => {
            const t = await window.kova.importFile(); if (!t) return;
            try { const d = JSON.parse(t) as AppData; if (!Array.isArray(d.cards)) throw 0; if (confirm(`Replace everything with this backup (${d.cards.length} cards)?`)) { replaceAll(d); toast('Backup restored'); } }
            catch { alert('That file is not a valid backup.'); }
          }}>Restore backup</Button>
          <Button onClick={() => window.kova.openDataFolder()}>Open data folder</Button>
          <Button variant="danger" onClick={() => { if (confirm('Delete all cards and settings? Export a backup first if you want to keep anything.')) replaceAll({ ...defaultData(), onboarded: true, profile: data.profile }); }}>Clear all cards</Button>
        </div>
      </section>
      <UpdatesPanel />
      <p className="muted center small">{APP_NAME} {info?.version}</p>
    </div>
  );
}

function UpdatesPanel() {
  const u = useUpdate();
  const busy = u.state === 'checking' || u.state === 'downloading';
  const line = {
    idle: 'Kova checks for new versions automatically when it starts and every few hours.',
    checking: 'Checking for updates…',
    none: `You're on the latest version.${u.checkedAt ? ` Checked ${relDay(u.checkedAt).toLowerCase()}.` : ''}`,
    available: `Version ${u.version} is available. ${u.selfUpdate === false && window.kova.platform === 'darwin' ? 'On Mac, download it and replace the app in Applications.' : ''}`,
    downloading: `Downloading version ${u.version}… ${u.percent ?? 0}%`,
    ready: `Version ${u.version} is downloaded. Restart Kova to finish — your work is saved.`,
    error: `Couldn't check for updates: ${u.error || 'unknown error'}. Check your internet connection.`,
    dev: 'Updates are delivered to the installed app. This is a development build.',
  }[u.state];
  return (
    <section className="panel pad">
      <h3><Icon name="refresh" size={16} /> Updates</h3>
      <div className="setting-row">
        <div><b>Version {u.current}</b><span>{line}</span></div>
        <div className="row-gap">
          {u.state === 'ready' && <Button variant="primary" icon="refresh" onClick={u.install}>Restart & update</Button>}
          {u.state === 'available' && <Button variant="primary" icon="download" onClick={u.install}>Download</Button>}
          {u.state !== 'ready' && u.state !== 'available' && <Button icon="refresh" disabled={busy} onClick={u.check}>{busy ? <Spinner /> : 'Check now'}</Button>}
        </div>
      </div>
      {u.state === 'downloading' && <div className="mini-progress" style={{ marginTop: 10 }}><span style={{ width: `${u.percent ?? 0}%` }} /></div>}
      {u.notes && (u.state === 'ready' || u.state === 'available') && <div className="release-notes"><h4>What's new in {u.version}</h4><Markdown text={u.notes} /></div>}
      <p className="meta" style={{ margin: '10px 0 0' }}><a onClick={() => window.kova.openExternal('https://github.com/venukumaraitech/kova-creator-studio/releases')}>All releases and changelogs →</a></p>
    </section>
  );
}
