import { friendlyError } from './ai';
import { BAD_MODELS, candidates, isModelProblem, rank } from './team';
import type { Card, Results, Settings } from './types';

export type MetricKey = 'views' | 'reach' | 'likes' | 'comments' | 'shares' | 'saves' | 'follows';
export const METRICS: { id: MetricKey; label: string }[] = [
  { id: 'views', label: 'Views' }, { id: 'reach', label: 'Reach' }, { id: 'likes', label: 'Likes' },
  { id: 'comments', label: 'Comments' }, { id: 'shares', label: 'Shares' }, { id: 'saves', label: 'Saves' }, { id: 'follows', label: 'Follows' },
];

export interface Extracted extends Partial<Record<MetricKey, number>> {
  platform?: string;
  caption?: string;
  date?: string;
}

export interface Shot { id: string; name: string; image: string; status: 'reading' | 'done' | 'error'; data?: Extracted; error?: string }

/** Downscale to fit NVIDIA's inline-image limit (~180 KB base64) while keeping digits legible. */
export async function prepareImage(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  const maxH = 1600, maxW = 900;
  let scale = Math.min(1, maxH / bmp.height, maxW / bmp.width);
  const canvas = document.createElement('canvas');
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    for (const q of [0.85, 0.72, 0.6]) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length < 175_000) return url;
    }
    scale *= 0.8;
  }
  return canvas.toDataURL('image/jpeg', 0.5);
}

const PROMPT = `This is a screenshot of social media post analytics (Instagram, YouTube Studio, TikTok, LinkedIn or similar).
Read the numbers exactly as shown. Return ONLY a JSON object, no other text:
{"platform": "instagram|youtube|tiktok|linkedin|x|other", "views": number|null, "reach": number|null, "likes": number|null, "comments": number|null, "shares": number|null, "saves": number|null, "follows": number|null, "caption": "first words of the post caption or title if visible, else null", "date": "post date as YYYY-MM-DD if visible, else null"}
Rules: "Views" or "Plays" -> views. "Accounts reached" -> reach. "Follows" or "Subscribers gained" -> follows. Expand abbreviations: 12.4K -> 12400, 1.2M -> 1200000. Use null for anything not visible. Never guess.`;

export function parseCount(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : undefined;
  const m = String(v).replace(/,/g, '').trim().match(/^([\d.]+)\s*([kKmMbB]?)/);
  if (!m) return undefined;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase() as 'k'] || 1;
  return Math.round(parseFloat(m[1]) * mult);
}

export function parseExtraction(text: string): Extracted | null {
  const body = text.replace(/```(json)?/g, '');
  const start = body.indexOf('{'), end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(body.slice(start, end + 1)); } catch { return null; }
  const out: Extracted = {};
  for (const m of METRICS) { const n = parseCount(raw[m.id]); if (n !== undefined) out[m.id] = n; }
  if (typeof raw.platform === 'string') out.platform = raw.platform.toLowerCase();
  if (typeof raw.caption === 'string' && raw.caption !== 'null') out.caption = raw.caption;
  if (typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.date)) out.date = raw.date.slice(0, 10);
  return out;
}

export async function readScreenshot(image: string, s: Settings): Promise<{ data?: Extracted; error?: string }> {
  const list = candidates('eyes', s, BAD_MODELS);
  if (s.modelCache?.ids.length && !rank('eyes', s.modelCache.ids).length && (s.team?.eyes?.model ?? 'auto') === 'auto')
    return { error: "None of the models on your NVIDIA account can read images right now. Type the numbers instead, or refresh models in Settings → Your AI team later." };
  let last = 'Unknown error';
  for (const model of list) {
    const r = await window.kova.vision({ baseUrl: s.baseUrl, model, prompt: PROMPT, image });
    if (r.ok) {
      const data = parseExtraction(r.text || '');
      if (!data) return { error: "Couldn't read numbers from that image. Try a clearer screenshot of the insights screen." };
      if (!METRICS.some(m => data[m.id] !== undefined)) return { error: 'No numbers found. Make sure the screenshot shows the insights / analytics screen.' };
      return { data };
    }
    last = r.error || last;
    if (!isModelProblem(last) && !/HTTP 400/.test(last)) break;
    BAD_MODELS.add(model);
  }
  return { error: friendlyError(last).replace('Pick another in Settings → Your AI team', "Choose a different Eyes model in Settings → Your AI team") };
}

export const toResults = (e: Extracted, prev?: Results): Results => {
  const r: Results = { ...prev };
  for (const m of METRICS) if (e[m.id] !== undefined) r[m.id] = e[m.id];
  return r;
};

/** Best-guess card for a screenshot: caption/title word overlap + closeness of post date. */
export function matchCard(e: Extracted, cards: Card[]): { card?: Card; score: number } {
  const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  const target = words(e.caption || '');
  let best: { card?: Card; score: number } = { score: 0 };
  for (const c of cards) {
    const text = [c.title, c.hooks?.chosen, ...Object.values(c.captions || {}), c.titles?.chosen !== undefined ? c.titles.options[c.titles.chosen]?.title : ''].join(' ');
    const cw = words(text);
    let overlap = 0; target.forEach(w => { if (cw.has(w)) overlap++; });
    let score = target.size ? overlap / Math.min(target.size, 8) : 0;
    const when = c.postedAt ?? c.scheduledAt;
    if (e.date && when) {
      const days = Math.abs(new Date(e.date).getTime() - when) / 86400e3;
      score += days < 1.5 ? 0.6 : days < 4 ? 0.25 : 0;
    }
    if (c.column === 'posted' && !c.results?.views) score += 0.1;
    if (score > best.score) best = { card: c, score };
  }
  return best.score >= 0.35 ? best : { score: best.score };
}
