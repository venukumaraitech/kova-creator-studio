export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const wordCount = (s = '') => (s.trim() ? s.trim().split(/\s+/).length : 0);
export const speakSeconds = (s = '') => Math.round(wordCount(s) / 2.5);
export const fmtDuration = (sec: number) => (sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`);

export function relDay(ts: number) {
  const d = new Date(ts), now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Tomorrow, ${time}`;
  if (diff === -1) return `Yesterday, ${time}`;
  if (diff > 1 && diff < 7) return `${d.toLocaleDateString([], { weekday: 'long' })}, ${time}`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + `, ${time}`;
}
export function timeAgo(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
export const startOfWeek = () => {
  const d = new Date(); const day = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
};
export const toLocalInput = (ts?: number) => {
  if (!ts) return '';
  const d = new Date(ts); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const stripThink = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
export const copy = (s: string) => navigator.clipboard.writeText(s);

/** Compact date for tight spaces: "Today 6 PM", "Tmrw 6 PM", "Thu 9:48 PM", "Dec 12". */
export function shortDay(ts: number) {
  const d = new Date(ts), now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
  if (diff === 0) return `Today ${t}`;
  if (diff === 1) return `Tmrw ${t}`;
  if (diff > 1 && diff < 7) return `${d.toLocaleDateString([], { weekday: 'short' })} ${t}`;
  if (diff < 0 && diff > -7) return `${d.toLocaleDateString([], { weekday: 'short' })} (late)`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
