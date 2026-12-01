import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { METRICS, matchCard, prepareImage, readScreenshot, toResults, type Extracted, type MetricKey, type Shot } from '../lib/vision';
import { FORMATS, type Card } from '../lib/types';
import { Icon } from './Icon';
import { Button, Spinner, useToast } from './ui';
import { cx, uid } from '../lib/util';

const imagesFrom = (list: FileList | DataTransferItemList | null | undefined): File[] => {
  const out: File[] = [];
  if (!list) return out;
  for (const it of Array.from(list as ArrayLike<File | DataTransferItem>)) {
    const f = it instanceof File ? it : it.kind === 'file' ? it.getAsFile() : null;
    if (f && f.type.startsWith('image/')) out.push(f);
  }
  return out;
};

/** Drop zone that also accepts Ctrl/⌘+V anywhere on the page while mounted, and a file picker. */
export function ShotDrop({ onFiles, multiple, compact, label }: { onFiles(files: File[]): void; multiple?: boolean; compact?: boolean; label?: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cb = useRef(onFiles); cb.current = onFiles;
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = imagesFrom(e.clipboardData?.items);
      if (files.length) { e.preventDefault(); cb.current(multiple ? files : files.slice(0, 1)); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [multiple]);
  const mod = window.kova.platform === 'darwin' ? '⌘' : 'Ctrl';
  return (
    <div className={cx('shot-drop', over && 'over', compact && 'compact')} role="button" tabIndex={0}
      onClick={() => input.current?.click()} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); const f = imagesFrom(e.dataTransfer.files); if (f.length) onFiles(multiple ? f : f.slice(0, 1)); }}>
      <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={e => { const f = imagesFrom(e.target.files); if (f.length) onFiles(f); e.target.value = ''; }} />
      <span className="shot-icon"><Icon name="image" size={compact ? 16 : 20} /></span>
      <span className="shot-text">
        <b>{label || (multiple ? 'Drop insights screenshots' : 'Drop an insights screenshot')}</b>
        <small>or paste with {mod} V · or click to choose{multiple ? ' · several at once is fine' : ''}</small>
      </span>
    </div>
  );
}

function MetricFields({ value, found, onChange }: { value: Extracted; found?: Set<MetricKey>; onChange(v: Extracted): void }) {
  return (
    <div className="shot-fields">
      {METRICS.map(m => (
        <label key={m.id} className={cx('shot-field', found?.has(m.id) && 'found')}>
          <span>{m.label}</span>
          <input inputMode="numeric" value={value[m.id] !== undefined ? value[m.id]!.toLocaleString() : ''} placeholder="—"
            onChange={e => { const n = e.target.value.replace(/[^\d]/g, ''); onChange({ ...value, [m.id]: n === '' ? undefined : Number(n) }); }} />
        </label>
      ))}
    </div>
  );
}

function Thumb({ src }: { src: string }) {
  const [big, setBig] = useState(false);
  return <>
    <button className="shot-thumb" onClick={() => setBig(true)} title="View full size"><img src={src} alt="Insights screenshot" /></button>
    {big && <div className="overlay center" onMouseDown={() => setBig(false)}><img className="shot-full" src={src} alt="Insights screenshot" /></div>}
  </>;
}

/** Single post: screenshot → review → save into this card's results. */
export function ResultsFromShot({ card, onSaved }: { card: Card; onSaved(): void }) {
  const { data, updateCard } = useStore();
  const toast = useToast();
  const [shot, setShot] = useState<Shot | null>(null);
  const [draft, setDraft] = useState<Extracted>({});

  const handle = async (files: File[]) => {
    const f = files[0];
    const image = await prepareImage(f);
    const s: Shot = { id: uid(), name: f.name, image, status: 'reading' };
    setShot(s);
    const r = await readScreenshot(image, data.settings);
    if (r.data) { setDraft(r.data); setShot({ ...s, status: 'done', data: r.data }); }
    else setShot({ ...s, status: 'error', error: r.error });
  };

  if (!shot) return <ShotDrop onFiles={handle} label="Fill in from a screenshot" />;
  const found = new Set(METRICS.filter(m => shot.data?.[m.id] !== undefined).map(m => m.id));
  return (
    <div className="shot-review">
      <Thumb src={shot.image} />
      <div className="shot-body">
        {shot.status === 'reading' && <div className="thinking"><Spinner /> Reading your numbers…</div>}
        {shot.status === 'error' && <>
          <p className="err-note">{shot.error}</p>
          <div className="row-gap"><Button onClick={() => setShot(null)}>Try another screenshot</Button></div>
        </>}
        {shot.status === 'done' && <>
          <p className="shot-head"><Icon name="check" size={14} /> Found {found.size} number{found.size === 1 ? '' : 's'}. Check them against the screenshot, then save.</p>
          <MetricFields value={draft} found={found} onChange={setDraft} />
          <div className="row-gap">
            <Button variant="primary" icon="check" onClick={() => {
              updateCard(card.id, c => ({ results: toResults(draft, c.results) }));
              toast('Results saved'); setShot(null); onSaved();
            }}>Save results</Button>
            <Button onClick={() => setShot(null)}>Discard</Button>
          </div>
        </>}
      </div>
    </div>
  );
}

type Row = Shot & { cardId?: string; draft: Extracted; guessed?: boolean };

/** Many screenshots at once, each matched to a post. */
export function BulkImport({ close }: { close(): void }) {
  const { data, updateCard } = useStore();
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const candidates = data.cards.filter(c => c.column === 'posted' || c.column === 'ready' || c.scheduledAt)
    .sort((a, b) => (b.postedAt ?? b.scheduledAt ?? 0) - (a.postedAt ?? a.scheduledAt ?? 0));
  const set = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));

  const add = async (files: File[]) => {
    const fresh: Row[] = [];
    for (const f of files.slice(0, 20)) fresh.push({ id: uid(), name: f.name, image: await prepareImage(f), status: 'reading', draft: {} });
    setRows(rs => [...rs, ...fresh]);
    // read one at a time: gentler on the free tier's rate limit
    for (const row of fresh) {
      const r = await readScreenshot(row.image, data.settings);
      if (r.data) {
        const m = matchCard(r.data, candidates);
        set(row.id, { status: 'done', data: r.data, draft: r.data, cardId: m.card?.id, guessed: !!m.card });
      } else set(row.id, { status: 'error', error: r.error });
    }
  };

  const ready = rows.filter(r => r.status === 'done' && r.cardId);
  const usedTwice = new Set(ready.map(r => r.cardId).filter((id, i, a) => a.indexOf(id) !== i));
  const apply = () => {
    for (const r of ready) {
      updateCard(r.cardId!, c => ({
        results: toResults(r.draft, c.results),
        ...(c.column !== 'posted' ? { column: 'posted' as const, postedAt: r.draft.date ? new Date(r.draft.date + 'T12:00').getTime() : c.scheduledAt ?? Date.now() } : {}),
      }));
    }
    toast(`Saved results for ${ready.length} post${ready.length === 1 ? '' : 's'}`);
    close();
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [close]);

  return (
    <div className="overlay" onMouseDown={close}>
      <div className="bulk" onMouseDown={e => e.stopPropagation()}>
        <header className="bulk-head">
          <div><h2>Import results from screenshots</h2><p className="sub small">Kova reads each screenshot and guesses which post it belongs to. Check the numbers and the match, then save.</p></div>
          <Button icon="x" onClick={close} title="Close (Esc)" />
        </header>
        <div className="bulk-body">
          <ShotDrop onFiles={add} multiple compact={rows.length > 0} />
          {rows.map(r => (
            <div key={r.id} className={cx('bulk-row', r.status === 'error' && 'bad')}>
              <Thumb src={r.image} />
              <div className="shot-body">
                {r.status === 'reading' && <div className="thinking"><Spinner /> Reading {r.name}…</div>}
                {r.status === 'error' && <div className="row-gap"><p className="err-note">{r.error}</p><Button size="sm" onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))}>Remove</Button></div>}
                {r.status === 'done' && <>
                  <div className="bulk-match">
                    <span className="meta">Post</span>
                    <select className={cx('input', !r.cardId && 'needs')} value={r.cardId || ''} onChange={e => set(r.id, { cardId: e.target.value || undefined, guessed: false })}>
                      <option value="">Choose which post this is…</option>
                      {candidates.map(c => <option key={c.id} value={c.id}>{c.title} · {FORMATS.find(f => f.id === c.format)!.label}{c.column !== 'posted' ? ' (not marked posted yet)' : ''}</option>)}
                    </select>
                    {r.guessed && <span className="pill guess">Best guess</span>}
                    <Button size="sm" icon="trash" title="Skip this screenshot" onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))} />
                  </div>
                  {r.data?.caption && <p className="meta bulk-cap">Caption on screenshot: “{r.data.caption}”{r.data.date ? ` · ${r.data.date}` : ''}</p>}
                  {usedTwice.has(r.cardId) && <p className="warn-text small">Two screenshots are matched to this post; the last one wins.</p>}
                  <MetricFields value={r.draft} found={new Set(METRICS.filter(m => r.data?.[m.id] !== undefined).map(m => m.id))} onChange={v => set(r.id, { draft: v })} />
                </>}
              </div>
            </div>
          ))}
        </div>
        <footer className="bulk-foot">
          <span className="meta">{rows.length === 0 ? 'Tip: screenshot the insights screen of each post on your phone, then send them to your computer.' : `${ready.length} of ${rows.length} ready to save`}</span>
          <Button variant="primary" icon="check" disabled={!ready.length || rows.some(r => r.status === 'reading')} onClick={apply}>Save {ready.length || ''} result{ready.length === 1 ? '' : 's'}</Button>
        </footer>
      </div>
    </div>
  );
}
