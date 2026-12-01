import type { Settings } from './types';

/** The creator jobs Kova's AI does. Each can use its own model and creativity. */
export type Job = 'write' | 'think' | 'eyes' | 'chat';

export const JOBS: { id: Job; name: string; emoji: string; does: string; creative: boolean }[] = [
  { id: 'write', name: 'Writer', emoji: '✍️', does: 'Ideas, hooks, scripts, captions, titles, repurposing', creative: true },
  { id: 'think', name: 'Researcher', emoji: '🔎', does: 'Research briefs, shoot plans, your strategist', creative: true },
  { id: 'chat', name: 'Sidekick', emoji: '💬', does: 'Ask Kova chat on every post', creative: true },
  { id: 'eyes', name: 'Eyes', emoji: '👀', does: 'Reads your insights screenshots', creative: false },
];

export const DEFAULT_TEAM: Settings['team'] = {
  write: { model: 'auto', creativity: 0.8 },
  think: { model: 'auto', creativity: 0.3 },
  chat: { model: 'auto', creativity: 0.6 },
  eyes: { model: 'auto', creativity: 0 },
};

// Things NVIDIA lists that are not chat models.
const NOT_CHAT = /embed|rerank|guard|safety|reward|retriev|parse|tts|asr|whisper|riva|clip\b|detector|ocr|translat|bge-|e5-|nv-embed|deplot|kosmos|neva|fuyu|vila|paligemma|cosmos|starcoder|codellama|codestral|coder|code-|math|sql|audio|speech|nemoretriever|flux|stable|sdxl|diffusion/i;
const SEES = /vision|-vl\b|-vl-|vlm|multimodal|pixtral|llama-4|gemma-3-(4|12|27)b|qwen3\.5|qwen2\.5-vl|nemotron.*vl/i;

/** Best-first preferences per job. Patterns, so they keep matching as NVIDIA renames versions. */
const PREFER: Record<Job, RegExp[]> = {
  write: [/kimi-k2/i, /deepseek-v3/i, /glm-?4\.[5-9]/i, /qwen3[^/]*(235b|480b|max)/i, /llama-4-maverick/i, /mistral-(large|medium)/i, /gpt-oss-120b/i, /llama-3\.3-70b/i, /nemotron-(super|ultra)/i, /gemma-3-27b/i, /llama-3\.1-405b/i, /llama/i],
  think: [/deepseek-v3|deepseek-r1/i, /gpt-oss-120b/i, /qwen3[^/]*235b/i, /kimi-k2/i, /glm-?4\.[5-9]/i, /nemotron-(super|ultra)/i, /llama-4-maverick/i, /llama-3\.3-70b/i, /llama/i],
  chat: [/llama-4-maverick/i, /llama-4-scout/i, /gpt-oss-20b/i, /mistral-small|ministral/i, /gemma-3-27b/i, /llama-3\.3-70b/i, /llama-3\.1-8b/i, /kimi-k2/i, /deepseek-v3/i, /llama/i],
  eyes: [/llama-4-maverick/i, /llama-4-scout/i, /qwen3\.5|qwen2\.5-vl|qwen.*-vl/i, /gemma-3-27b/i, /llama-3\.2-90b-vision/i, /nemotron.*vl/i, /phi-4-multimodal|phi-3\.5-vision/i, /gemma-3-12b/i, /llama-3\.2-11b-vision/i, /pixtral/i],
};

/** Short creator-facing description for well-known model families. */
const NOTES: [RegExp, string][] = [
  [/kimi-k2/i, 'Natural, punchy writer'],
  [/deepseek/i, 'Sharp reasoning · good with Hinglish & Tenglish'],
  [/glm/i, 'Solid all-rounder, a bit formal'],
  [/qwen/i, 'Strong at many languages'],
  [/llama-4-maverick/i, 'Fast, can read images'],
  [/llama-4-scout/i, 'Quick, can read images'],
  [/gpt-oss-120b/i, 'Careful, structured thinker'],
  [/gpt-oss-20b/i, 'Quick and tidy'],
  [/nemotron/i, 'NVIDIA-tuned, structured'],
  [/mistral-(large|medium)/i, 'Polished writing'],
  [/mistral-small|ministral/i, 'Fast and light'],
  [/gemma-3/i, 'Small, can read images'],
  [/llama-3\.3-70b/i, 'Reliable all-rounder'],
  [/8b|3b|mini|small/i, 'Instant replies'],
  [/vision|vl/i, 'Can read images'],
];

export function chatModels(ids: string[]) {
  return ids.filter(id => !NOT_CHAT.test(id)).sort();
}

export function prettyName(id: string) {
  const [owner, name = owner] = id.split('/');
  const nice = name.replace(/-instruct$|-it$|-chat$/i, '').replace(/-/g, ' ')
    .replace(/\b(\d+)b\b/gi, '$1B').replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\bV(\d)/g, 'v$1');
  return { name: nice, owner };
}
export const noteFor = (id: string) => NOTES.find(([re]) => re.test(id))?.[1] || '';

/** Models ranked best-first for a job. Unranked models follow, alphabetically. */
export function rank(job: Job, ids: string[]): string[] {
  let pool = chatModels(ids);
  if (job === 'eyes') pool = pool.filter(id => SEES.test(id));
  const score = (id: string) => { const i = PREFER[job].findIndex(re => re.test(id)); return i < 0 ? 999 : i; };
  // within a family prefer bigger / newer names (longer version strings sort later)
  return [...pool].sort((a, b) => score(a) - score(b) || b.localeCompare(a, undefined, { numeric: true }));
}

/** Models to try, in order, for one job. Explicit choice first; Auto tries the top few. */
export function candidates(job: Job, s: Settings, bad: Set<string> = new Set()): string[] {
  const chosen = s.team?.[job]?.model;
  const ids = s.modelCache?.ids || [];
  const ranked = rank(job, ids).filter(id => !bad.has(id));
  if (chosen && chosen !== 'auto') return [chosen, ...ranked.filter(x => x !== chosen).slice(0, 2)];
  if (ranked.length) return ranked.slice(0, 3);
  // never fetched the list yet: fall back to the classic default
  return job === 'eyes' ? [s.visionModel] : [s.model];
}

export const creativityOf = (job: Job, s: Settings) => s.team?.[job]?.creativity ?? DEFAULT_TEAM[job].creativity;

/** Errors that mean "this model isn't usable on this account" (worth trying the next one). */
export const isModelProblem = (e: string) => /MODEL_NOT_FOUND|Function .*not found|not found for account|HTTP (404|410|422|500|502|503)/i.test(e);

// Session memory of models that failed, so Auto skips them until restart.
export const BAD_MODELS = new Set<string>();
