import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { HOOK_FORMULAS, SCRIPT_STRUCTURES } from '../lib/formulas';
import type { LibKind } from '../lib/types';
import { Icon, type IconName } from '../components/Icon';
import { Button, Empty, useToast } from '../components/ui';
import { copy, cx, timeAgo } from '../lib/util';
import type { Nav } from '../App';

const ONE: Record<LibKind, string> = { hook: 'Hook', inspo: 'Inspiration', caption: 'Caption / CTA', idea: 'Idea' };
const KINDS: { id: LibKind; label: string; icon: IconName; placeholder: string }[] = [
  { id: 'hook', label: 'Hooks', icon: 'hook', placeholder: 'A hook that stopped your scroll…' },
  { id: 'inspo', label: 'Inspiration', icon: 'sparkle', placeholder: 'What did you like about it? Paste the link below.' },
  { id: 'caption', label: 'Captions & CTAs', icon: 'caption', placeholder: 'A caption, CTA or hashtag set you reuse…' },
  { id: 'idea', label: 'Idea dump', icon: 'bulb', placeholder: 'A half-formed thought for later…' },
];
type Tab = 'all' | LibKind | 'formulas';

export function LibraryView({ nav }: { nav: Nav }) {
  const { data, addLib, deleteLib, restoreLib, addCard } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<LibKind>('hook');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');

  const items = useMemo(() => {
    const ql = q.toLowerCase();
    return data.library.filter(i => (tab === 'all' || i.kind === tab) && (!ql || i.text.toLowerCase().includes(ql) || i.url?.toLowerCase().includes(ql)));
  }, [data.library, tab, q]);
  const counts = useMemo(() => Object.fromEntries(KINDS.map(k => [k.id, data.library.filter(i => i.kind === k.id).length])), [data.library]);

  const save = () => {
    if (!text.trim() && !url.trim()) return;
    addLib({ kind, text: text.trim() || url.trim(), url: url.trim() || undefined });
    setText(''); setUrl('');
    toast('Saved to your swipe file');
  };
  const toPost = (t: string, note?: string) => { const c = addCard({ title: t.slice(0, 90), notes: note || '' }); nav({ view: 'card', id: c.id, step: 'research' }); };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Swipe file</p>
        <h1>Save what works. Steal like an artist.</h1>
        <p className="sub">Hooks that stopped your scroll, posts you wish you'd made, CTAs you reuse. Kova studies your saved hooks every time it writes new ones.</p>
      </header>

      <div className="capture-card">
        <div className="segmented">
          {KINDS.map(k => <button key={k.id} className={cx(kind === k.id && 'on')} onClick={() => setKind(k.id)}>{k.label}</button>)}
        </div>
        <textarea rows={2} value={text} onChange={e => setText(e.target.value)} placeholder={KINDS.find(k => k.id === kind)!.placeholder}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); }} />
        <div className="capture-foot">
          <div className="url-in"><Icon name="link" size={14} /><input value={url} onChange={e => setUrl(e.target.value)} placeholder="Link (optional)" /></div>
          <span className="meta">Ctrl + Enter</span>
          <Button variant="primary" icon="plus" disabled={!text.trim() && !url.trim()} onClick={save}>Save</Button>
        </div>
      </div>

      <div className="lib-bar">
        <div className="subtabs">
          <button className={cx(tab === 'all' && 'on')} onClick={() => setTab('all')}>All<em>{data.library.length}</em></button>
          {KINDS.map(k => <button key={k.id} className={cx(tab === k.id && 'on')} onClick={() => setTab(k.id)}><Icon name={k.icon} size={13} />{k.label}{counts[k.id] > 0 && <em>{counts[k.id]}</em>}</button>)}
          <button className={cx(tab === 'formulas' && 'on')} onClick={() => setTab('formulas')}><Icon name="wand" size={13} />Formulas</button>
        </div>
        {tab !== 'formulas' && <div className="search-box"><Icon name="search" size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search" /></div>}
      </div>

      {tab === 'formulas' ? (
        <>
          <h4 style={{ marginTop: 8 }}>Hook formulas</h4>
          <div className="formula-list">
            {HOOK_FORMULAS.map(f => (
              <div key={f.id} className="formula static">
                <span className="angle">{f.cat}</span><b>{f.text}</b><small>e.g. {f.example}</small>
                <div className="lib-actions"><Button size="sm" icon="copy" onClick={() => { copy(f.text); toast('Copied'); }}>Copy</Button></div>
              </div>
            ))}
          </div>
          <h4 style={{ marginTop: 28 }}>Script structures</h4>
          <div className="formula-list">
            {SCRIPT_STRUCTURES.map(s => (
              <div key={s.name} className="formula static"><b>{s.name}</b><ol className="beats">{s.beats.map(b => <li key={b}>{b}</li>)}</ol></div>
            ))}
          </div>
        </>
      ) : items.length === 0 ? (
        <Empty icon="star" mood="think" title={data.library.length ? 'Nothing matches' : 'Your swipe file is empty'}
          body={data.library.length ? 'Try another search or tab.' : 'Save hooks and posts that catch your eye. Star AI hooks you like in any post and they land here too.'} />
      ) : (
        <div className="lib-grid">
          {items.map(i => {
            const k = KINDS.find(x => x.id === i.kind)!;
            return (
              <div key={i.id} className="lib-item">
                <div className="lib-top"><span className="angle"><Icon name={k.icon} size={11} /> {ONE[k.id]}</span><span className="meta">{timeAgo(i.createdAt)}</span></div>
                <p>{i.text}</p>
                {i.url && <button className="lib-link" onClick={() => window.kova.openExternal(i.url!)}><Icon name="external" size={12} />{i.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)}</button>}
                <div className="lib-actions">
                  <Button size="sm" icon="copy" onClick={() => { copy(i.text); toast('Copied'); }}>Copy</Button>
                  {(i.kind === 'idea' || i.kind === 'inspo') && <Button size="sm" variant="subtle" icon="arrowRight" onClick={() => toPost(i.text, i.url ? `Inspired by: ${i.url}` : '')}>Make a post</Button>}
                  <Button size="sm" icon="trash" title="Delete" onClick={() => { const it = deleteLib(i.id); if (it) toast('Deleted', { label: 'Undo', run: () => restoreLib(it) }); }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
