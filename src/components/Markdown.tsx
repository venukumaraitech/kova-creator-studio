import { Fragment, useState, type ReactNode } from 'react';
import type { Source } from '../lib/types';

// Small, safe Markdown renderer: headings, lists, bold/italic, inline code, links, [n] citations.
function inline(text: string, sources?: Source[]): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[(\d+(?:\s*,\s*\d+)*)\](?!\()|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)]+)/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k++}>{t.slice(1, -1)}</code>);
    else if (m[2]) {
      out.push(<Fragment key={k++}>{m[2].split(/\s*,\s*/).map(n => {
        const s = sources?.[+n - 1];
        return <sup key={n} className="cite" title={s?.title} onClick={() => s && window.kova.openExternal(s.url)}>{n}</sup>;
      })}</Fragment>);
    } else if (t.startsWith('[')) {
      const lm = t.match(/\[([^\]]+)\]\(([^)]+)\)/)!;
      out.push(<a key={k++} onClick={() => window.kova.openExternal(lm[2])}>{lm[1]}</a>);
    } else if (t.startsWith('http')) out.push(<a key={k++} onClick={() => window.kova.openExternal(t)}>{t}</a>);
    else out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, sources, streaming, checklist }: { text: string; sources?: Source[]; streaming?: boolean; checklist?: boolean }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? 'ol' : 'ul';
    const key = blocks.length;
    blocks.push(<L key={key} className={checklist ? 'checks' : undefined}>{list.items.map((it, i) => {
      if (!checklist) return <li key={i}>{inline(it, sources)}</li>;
      const id = `${key}:${i}`; const on = checked.has(id);
      return <li key={i} className={on ? 'done' : ''} onClick={() => setChecked(s => { const n = new Set(s); if (on) n.delete(id); else n.add(id); return n; })}><span className="cb" />{inline(it, sources)}</li>;
    })}</L>);
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,4})\s+(.*)/);
    const ul = line.match(/^\s*[-*•]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (h) { flush(); const H = (`h${Math.min(h[1].length + 1, 5)}`) as 'h2'; blocks.push(<H key={blocks.length}>{inline(h[2], sources)}</H>); }
    else if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((ul || ol)![1]);
    } else if (!line.trim()) flush();
    else { flush(); blocks.push(<p key={blocks.length}>{inline(line, sources)}</p>); }
  }
  flush();
  return <div className={streaming ? 'md streaming' : 'md'}>{blocks}</div>;
}
