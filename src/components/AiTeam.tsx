import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { JOBS, candidates, noteFor, prettyName, rank, BAD_MODELS, type Job } from '../lib/team';
import { refreshModels } from '../lib/ai';
import { Button, Spinner } from './ui';
import { Icon } from './Icon';
import { cx, timeAgo } from '../lib/util';

/** Loads the live model list once if it's missing or older than a day. */
export function useModelList() {
  const { data, setSettings, keyStatus } = useStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const cache = data.settings.modelCache;
  const refresh = async () => {
    setLoading(true); setError('');
    const r = await refreshModels(data.settings.baseUrl);
    setLoading(false);
    if ('error' in r) setError(r.error || ''); else { BAD_MODELS.clear(); setSettings({ modelCache: r }); }
  };
  useEffect(() => {
    const local = /localhost|127\.0\.0\.1/.test(data.settings.baseUrl);
    if ((keyStatus.ai || local) && (!cache || Date.now() - cache.at > 86400e3)) refresh();
  }, [keyStatus.ai, data.settings.baseUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ids: cache?.ids || [], at: cache?.at, loading, error, refresh };
}

function ModelSelect({ job, ids, value, onChange }: { job: Job; ids: string[]; value: string; onChange(v: string): void }) {
  const ranked = useMemo(() => rank(job, ids), [job, ids]);
  const autoPick = ranked.find(id => !BAD_MODELS.has(id));
  const top = ranked.slice(0, 5);
  const rest = ranked.slice(5);
  return (
    <select className="input model-select" value={value} onChange={e => onChange(e.target.value)}>
      <option value="auto">Auto — best available{autoPick ? ` (${prettyName(autoPick).name})` : ''}</option>
      {top.length > 0 && <optgroup label="Recommended for this job">{top.map(id => <option key={id} value={id}>{prettyName(id).name} · {prettyName(id).owner}</option>)}</optgroup>}
      {rest.length > 0 && <optgroup label="All models">{rest.map(id => <option key={id} value={id}>{prettyName(id).name} · {prettyName(id).owner}</option>)}</optgroup>}
      {value !== 'auto' && !ids.includes(value) && <option value={value}>{value} (not in your list)</option>}
    </select>
  );
}

const CREATIVITY = (v: number) => (v < 0.35 ? 'Precise' : v < 0.65 ? 'Balanced' : v < 0.95 ? 'Creative' : 'Wild');

export function AiTeam() {
  const { data, setSettings } = useStore();
  const { ids, at, loading, error, refresh } = useModelList();
  const s = data.settings;
  const [tests, setTests] = useState<Record<string, { state: 'run' | 'ok' | 'fail'; ms?: number; err?: string }>>({});

  const setJob = (job: Job, patch: Partial<{ model: string; creativity: number }>) =>
    setSettings({ team: { ...s.team, [job]: { ...s.team[job], ...patch } } });

  const test = async (job: Job) => {
    const model = candidates(job, s, BAD_MODELS)[0];
    setTests(t => ({ ...t, [job]: { state: 'run' } }));
    const t0 = performance.now();
    const r = await window.kova.testAI({ baseUrl: s.baseUrl, model });
    setTests(t => ({ ...t, [job]: r.ok ? { state: 'ok', ms: Math.round(performance.now() - t0) } : { state: 'fail', err: (r.error || '').slice(0, 120) } }));
  };

  return (
    <div className="team">
      <div className="team-bar">
        <span className="meta">{loading ? 'Loading your models from NVIDIA…' : ids.length ? `${ids.length} models on your NVIDIA account · updated ${at ? timeAgo(at) : ''}` : 'Add your key above to load the models your account can use.'}</span>
        <Button size="sm" icon="refresh" disabled={loading} onClick={refresh}>{loading ? <Spinner /> : 'Refresh'}</Button>
      </div>
      {error && <p className="err-note">{error}</p>}
      <div className="team-grid">
        {JOBS.map(j => {
          const cur = candidates(j.id, s, BAD_MODELS)[0];
          const t = tests[j.id];
          const noEyes = j.id === 'eyes' && ids.length > 0 && rank('eyes', ids).length === 0;
          return (
            <div key={j.id} className={`team-card job-${j.id}`}>
              <div className="team-head">
                <span className="team-emoji">{j.emoji}</span>
                <div><b>{j.name}</b><small>{j.does}</small></div>
              </div>
              <ModelSelect job={j.id} ids={ids} value={s.team[j.id].model} onChange={v => setJob(j.id, { model: v })} />
              <p className="team-note">
                {noEyes ? 'No model on your account can read images right now — you can still type numbers.' : cur ? <>Using <b>{prettyName(cur).name}</b>{noteFor(cur) && ` — ${noteFor(cur)}`}</> : ''}
              </p>
              {j.creative && (
                <label className="team-slider">
                  <span>Creativity <em>{CREATIVITY(s.team[j.id].creativity)}</em></span>
                  <input type="range" min={0} max={1.2} step={0.05} value={s.team[j.id].creativity} onChange={e => setJob(j.id, { creativity: +e.target.value })} />
                </label>
              )}
              <div className="team-test">
                <Button size="sm" onClick={() => test(j.id)} disabled={!cur || t?.state === 'run'}>{t?.state === 'run' ? <Spinner /> : 'Test'}</Button>
                {t?.state === 'ok' && <span className="ok-note"><Icon name="check" size={13} /> Works · {(t.ms! / 1000).toFixed(1)}s</span>}
                {t?.state === 'fail' && <span className="err-note small">Not working on your account. Pick another model.</span>}
              </div>
            </div>
          );
        })}
      </div>
      <p className={cx('meta', 'team-foot')}>Auto picks the best model for each job and skips any that fail on your account. NVIDIA's free models change often — hit Refresh to see what's new.</p>
    </div>
  );
}
