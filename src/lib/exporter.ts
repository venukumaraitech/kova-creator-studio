import { FORMATS, PLATFORMS, type Card } from './types';

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';

export function packageMd(c: Card) {
  const f = FORMATS.find(x => x.id === c.format)!;
  const out = [`# ${c.title}`, `*${f.label}*${c.pillar ? ` · ${c.pillar}` : ''}${c.scheduledAt ? ` · scheduled ${new Date(c.scheduledAt).toLocaleString()}` : ''}`];
  if (c.notes) out.push('## Notes', c.notes);
  if (c.hooks?.chosen) out.push('## Hook', c.hooks.chosen);
  if (c.script) out.push('## Script', c.script);
  if (c.shotlist) out.push('## Shoot plan', c.shotlist);
  if (c.titles?.chosen !== undefined && c.titles.options[c.titles.chosen]) { const t = c.titles.options[c.titles.chosen]; out.push('## Title', t.title, `Thumbnail text: **${t.thumb}**`); }
  if (c.captions) for (const [p, t] of Object.entries(c.captions)) if (t) out.push(`## Caption — ${PLATFORMS.find(x => x.id === p)?.label}`, t);
  if (c.research) out.push('## Research', c.research.brief, '### Sources', ...c.research.sources.map((s, i) => `${i + 1}. [${s.title}](${s.url})`));
  if (c.repurpose) out.push('## Repurpose', c.repurpose);
  return out.join('\n\n') + '\n';
}
