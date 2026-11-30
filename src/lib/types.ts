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

export interface Source { url: string; title: string }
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
  results?: { views?: string; note?: string };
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
}

export interface Settings {
  baseUrl: string;
  model: string;
  temperature: number;
  searchProvider: 'duckduckgo' | 'tavily';
  reminders: boolean;
  voice: boolean;
}

export interface AppData {
  version: 1;
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  cards: Card[];
  reminded: Record<string, number>;
}

export const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1';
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
    language: 'English', pastScripts: ['', '', ''], platforms: ['instagram', 'youtube'], weeklyGoal: 3,
  },
  settings: { baseUrl: NVIDIA_URL, model: MODEL_PRESETS[0].id, temperature: 0.75, searchProvider: 'duckduckgo', reminders: true, voice: true },
  cards: [],
  reminded: {},
});
