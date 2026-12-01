export type Column = 'idea' | 'research' | 'script' | 'ready' | 'posted';
export const COLUMNS: { id: Column; label: string; hint: string }[] = [
  { id: 'idea', label: 'Ideas', hint: 'Raw sparks. Capture fast, judge later.' },
  { id: 'research', label: 'Research', hint: 'Facts, stats and sources gathered.' },
  { id: 'script', label: 'Script', hint: 'Hook chosen, script in progress.' },
  { id: 'ready', label: 'Ready', hint: 'Captions and title done. Waiting to post.' },
  { id: 'posted', label: 'Posted', hint: 'Live. Learn from it.' },
];

export type Format = 'reel30' | 'short60' | 'yt10' | 'carousel' | 'linkedin' | 'thread';
export const FORMATS: { id: Format; label: string; words: number; desc: string }[] = [
  { id: 'reel30', label: '30s Reel', words: 75, desc: 'Instagram Reel / TikTok' },
  { id: 'short60', label: '60s Short', words: 150, desc: 'YouTube Short / long Reel' },
  { id: 'yt10', label: '10-min Video', words: 1400, desc: 'YouTube long-form' },
  { id: 'carousel', label: 'Carousel', words: 180, desc: '8–10 slides' },
  { id: 'linkedin', label: 'LinkedIn Post', words: 220, desc: 'Text post' },
  { id: 'thread', label: 'X Thread', words: 260, desc: '6–9 posts' },
];

export type Platform = 'instagram' | 'youtube' | 'linkedin' | 'x' | 'tiktok';
export const PLATFORMS: { id: Platform; label: string }[] = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'x', label: 'X' },
  { id: 'tiktok', label: 'TikTok' },
];

export type LangPreset = 'English' | 'Hinglish' | 'Tenglish' | 'Tanglish' | 'Custom';
export interface Source { url: string; title: string }
export interface Pillar { id: string; name: string; color: string }
export const PILLAR_COLORS = ['#ff8a4c', '#7aa2ff', '#4ade80', '#b08cff', '#ffb547', '#f472b6', '#2dd4bf'];
export interface ScriptVersion { text: string; at: number; label: string }
export interface Results { reach?: number; views?: number; likes?: number; comments?: number; shares?: number; saves?: number; follows?: number; note?: string }
export type LibKind = 'hook' | 'inspo' | 'caption' | 'idea';
export interface LibItem { id: string; kind: LibKind; text: string; url?: string; note?: string; tags: string[]; createdAt: number; fromCard?: string }
export interface ChatMsg { role: 'user' | 'assistant'; content: string; at: number }
export interface TitleOption { title: string; thumb: string }

export interface Card {
  id: string;
  title: string;
  notes: string;
  column: Column;
  format: Format;
  platforms: Platform[];
  createdAt: number;
  updatedAt: number;
  scheduledAt?: number;
  postedAt?: number;
  research?: { query: string; brief: string; sources: Source[]; at: number };
  hooks?: { options: string[]; chosen?: string };
  script?: string;
  captions?: Partial<Record<Platform, string>>;
  titles?: { options: TitleOption[]; chosen?: number };
  repurpose?: string;
  shotlist?: string;
  pillar?: string;
  scriptVersions?: ScriptVersion[];
  chat?: ChatMsg[];
  results?: Results;
}

export interface Profile {
  name: string;
  handle: string;
  niche: string;
  audience: string;
  tone: string;
  doSay: string;
  dontSay: string;
  language: string;
  pastScripts: string[];
  platforms: Platform[];
  weeklyGoal: number;
  pillars: Pillar[];
  postTime: string;
  style: { lang: LangPreset; emoji: 'none' | 'some' | 'lots'; spice: 'safe' | 'bold' | 'spicy'; rules: string };
}

export interface Settings {
  baseUrl: string;
  model: string;
  temperature: number;
  searchProvider: 'duckduckgo' | 'tavily';
  reminders: boolean;
  voice: boolean;
  theme: 'dark' | 'light' | 'system';
  popTheme?: boolean;
  visionModel: string;
  team: Record<'write' | 'think' | 'eyes' | 'chat', { model: string; creativity: number }>;
  modelCache?: { ids: string[]; at: number };
  quickCapture: boolean;
}

export interface AppData {
  version: 1;
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  cards: Card[];
  library: LibItem[];
  reminded: Record<string, number>;
  lastVersion?: string;
}

export const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1';
export const VISION_PRESETS = [
  { id: 'meta/llama-3.2-90b-vision-instruct', label: 'Llama 3.2 90B Vision', note: 'Most accurate at reading numbers' },
  { id: 'meta/llama-3.2-11b-vision-instruct', label: 'Llama 3.2 11B Vision', note: 'Faster, fine for clear screenshots' },
];
export const MODEL_PRESETS = [
  { id: 'meta/llama-3.3-70b-instruct', label: 'Llama 3.3 70B', note: 'Best all-rounder for writing' },
  { id: 'nvidia/llama-3.3-nemotron-super-49b-v1.5', label: 'Nemotron Super 49B', note: 'Sharp, structured output' },
  { id: 'mistralai/mistral-small-24b-instruct', label: 'Mistral Small 24B', note: 'Fast, good for captions' },
  { id: 'meta/llama-3.1-8b-instruct', label: 'Llama 3.1 8B', note: 'Fastest, lightest' },
];

export const defaultData = (): AppData => ({
  version: 1,
  onboarded: false,
  profile: {
    name: '', handle: '', niche: '', audience: '', tone: '', doSay: '', dontSay: '',
    language: 'English', pastScripts: ['', '', ''], platforms: ['instagram', 'youtube'], weeklyGoal: 3, pillars: [], postTime: '18:00', style: { lang: 'English', emoji: 'some', spice: 'bold', rules: '' },
  },
  settings: { baseUrl: NVIDIA_URL, model: MODEL_PRESETS[0].id, temperature: 0.75, searchProvider: 'duckduckgo', reminders: true, voice: true, theme: 'light', popTheme: true, quickCapture: true, visionModel: 'meta/llama-3.2-90b-vision-instruct',
    team: { write: { model: 'auto', creativity: 0.8 }, think: { model: 'auto', creativity: 0.3 }, chat: { model: 'auto', creativity: 0.6 }, eyes: { model: 'auto', creativity: 0 } } },
  cards: [],
  library: [],
  reminded: {},
});
