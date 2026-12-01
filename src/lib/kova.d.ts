import type { AppData } from './types';
export interface UpdateState {
  state: 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'error' | 'dev';
  current: string; version?: string; notes?: string; percent?: number; error?: string; url?: string; checkedAt?: number;
  packaged?: boolean; selfUpdate?: boolean;
}
declare global {
  interface Window {
    kova: {
      platform: string;
      load(): Promise<AppData | null>;
      save(d: AppData): Promise<boolean>;
      secretsStatus(): Promise<{ ai: boolean; search: boolean; encrypted: boolean }>;
      setSecrets(p: { aiKey?: string; searchKey?: string }): Promise<boolean>;
      chat(r: { id: string; baseUrl: string; model: string; messages: { role: string; content: string }[]; temperature?: number; maxTokens?: number }): Promise<{ ok: boolean; text?: string; error?: string }>;
      cancel(id: string): Promise<boolean>;
      models(r: { baseUrl: string }): Promise<{ ok: boolean; ids?: string[]; error?: string }>;
      vision(r: { baseUrl: string; model: string; prompt: string; image: string }): Promise<{ ok: boolean; text?: string; error?: string }>;
      testAI(c: { baseUrl: string; model: string }): Promise<{ ok: boolean; error?: string }>;
      onChunk(cb: (d: { id: string; delta: string }) => void): () => void;
      gather(r: { id: string; query?: string; urls?: string[]; provider?: string; count?: number }): Promise<{ ok: boolean; error?: string; sources: { url: string; title: string; text: string }[] }>;
      onResearchProgress(cb: (d: { id: string; msg: string }) => void): () => void;
      openExternal(u: string): Promise<void>;
      notify(n: { title: string; body: string }): Promise<void>;
      exportFile(o: { name: string; content: string; ext?: string }): Promise<boolean>;
      backupAll(c: string): Promise<boolean>;
      importFile(): Promise<string | null>;
      info(): Promise<{ version: string; dataDir: string; platform: string }>;
      openDataFolder(): Promise<void>;
      setTheme(t: 'dark' | 'light'): Promise<void>;
      getUpdate(): Promise<UpdateState>;
      checkUpdate(): Promise<UpdateState>;
      installUpdate(): Promise<void>;
      onUpdate(cb: (s: UpdateState) => void): () => void;
      setQuickCapture(on: boolean): Promise<boolean>;
      submitCapture(i: { kind: 'idea' | 'hook'; text: string }): Promise<void>;
      closeCapture(): Promise<void>;
      onCapture(cb: (i: { kind: 'idea' | 'hook'; text: string }) => void): () => void;
    };
  }
}
export {};
