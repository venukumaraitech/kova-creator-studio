import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { stripThink, uid } from './util';
import { BAD_MODELS, candidates, creativityOf, isModelProblem, prettyName, type Job } from './team';

type Msg = { role: string; content: string };

export function friendlyError(e: string): string {
  if (e === 'NO_KEY') return 'Add your free NVIDIA API key in Settings to start generating.';
  if (e === 'BAD_KEY') return 'Your API key was rejected. Check it in Settings → AI.';
  if (e === 'RATE_LIMIT') return 'NVIDIA\'s free tier is busy or you hit the rate limit. Wait a minute and try again.';
  if (e.startsWith('MODEL_NOT_FOUND')) return `Model "${e.split(':').slice(1).join(':')}" isn't available on your account. Pick another in Settings → Your AI team.`;
  if (e === 'CANCELLED') return '';
  if (/fetch failed|ENOTFOUND|ECONN|ERR_INTERNET|ERR_NAME/i.test(e)) return 'Could not reach NVIDIA. Check your internet connection.';
  return e;
}

export interface RunOpts { job?: Job; maxTokens?: number; boost?: number; model?: string }

/** Stream a completion for a creator job. Auto mode falls through to the next-best model if one isn't usable. */
export function useGenerate() {
  const { data } = useStore();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [model, setModel] = useState('');
  const idRef = useRef('');

  useEffect(() => window.kova.onChunk(({ id, delta }) => {
    if (id === idRef.current) setText(t => t + delta);
  }), []);
  useEffect(() => () => { if (idRef.current) window.kova.cancel(idRef.current); }, []);

  const run = useCallback(async (messages: Msg[], opts: RunOpts = {}) => {
    const job = opts.job || 'write';
    const s = data.settings;
    const list = opts.model ? [opts.model] : candidates(job, s, BAD_MODELS);
    const temperature = Math.max(0, Math.min(1.3, creativityOf(job, s) + (opts.boost || 0)));
    setError(''); setBusy(true);
    let lastErr = 'Unknown error';
    for (const m of list) {
      const id = uid();
      idRef.current = id;
      setText(''); setModel(m);
      const r = await window.kova.chat({ id, baseUrl: s.baseUrl, model: m, messages, temperature, maxTokens: opts.maxTokens ?? 1800 });
      if (idRef.current !== id) return null;
      if (r.ok) { setBusy(false); const out = stripThink(r.text || ''); setText(out); return out; }
      lastErr = r.error || lastErr;
      if (opts.model || !isModelProblem(lastErr)) break;
      BAD_MODELS.add(m); // skip it for the rest of this session
    }
    setBusy(false);
    setError(friendlyError(lastErr));
    return null;
  }, [data.settings]);

  const cancel = useCallback(() => {
    if (idRef.current) window.kova.cancel(idRef.current);
    setBusy(false);
  }, []);

  return { text: stripThink(text), busy, error, run, cancel, setError, model, modelName: model ? prettyName(model).name : '' };
}

/** Refresh the live list of models this NVIDIA key can use. */
export async function refreshModels(baseUrl: string) {
  const r = await window.kova.models({ baseUrl });
  return r.ok ? { ids: r.ids || [], at: Date.now() } : { error: friendlyError(r.error || 'Unknown error') };
}
