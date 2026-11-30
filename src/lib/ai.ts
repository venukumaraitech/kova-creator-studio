import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { stripThink, uid } from './util';

type Msg = { role: string; content: string };

export function friendlyError(e: string): string {
  if (e === 'NO_KEY') return 'Add your free NVIDIA API key in Settings to start generating.';
  if (e === 'BAD_KEY') return 'Your API key was rejected. Check it in Settings → AI.';
  if (e === 'RATE_LIMIT') return 'The free tier is busy or you hit the rate limit. Wait a minute and try again.';
  if (e.startsWith('MODEL_NOT_FOUND')) return `Model "${e.split(':').slice(1).join(':')}" isn't available. Pick another in Settings → AI.`;
  if (e === 'CANCELLED') return '';
  if (/fetch failed|ENOTFOUND|ECONN/i.test(e)) return 'Could not reach the AI service. Check your internet connection.';
  return e;
}

/** Stream a completion. `text` updates live; resolves to the final text (or null on error/cancel). */
export function useGenerate() {
  const { data } = useStore();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const idRef = useRef('');

  useEffect(() => window.kova.onChunk(({ id, delta }) => {
    if (id === idRef.current) setText(t => t + delta);
  }), []);
  useEffect(() => () => { if (idRef.current) window.kova.cancel(idRef.current); }, []);

  const run = useCallback(async (messages: Msg[], opts: { maxTokens?: number; temperature?: number } = {}) => {
    const id = uid();
    idRef.current = id;
    setText(''); setError(''); setBusy(true);
    const r = await window.kova.chat({
      id, baseUrl: data.settings.baseUrl, model: data.settings.model, messages,
      temperature: opts.temperature ?? data.settings.temperature, maxTokens: opts.maxTokens ?? 1800,
    });
    if (idRef.current !== id) return null;
    setBusy(false);
    if (!r.ok) { setError(friendlyError(r.error || 'Unknown error')); return null; }
    const out = stripThink(r.text || '');
    setText(out);
    return out;
  }, [data.settings]);

  const cancel = useCallback(() => {
    if (idRef.current) window.kova.cancel(idRef.current);
    setBusy(false);
  }, []);

  return { text: stripThink(text), busy, error, run, cancel, setError };
}
