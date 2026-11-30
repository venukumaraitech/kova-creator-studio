import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import * as P from '../lib/prompts';
import { COLUMNS, FORMATS, PLATFORMS, type Card, type Column, type Format, type Platform } from '../lib/types';
import { STEPS, stepDone, type Step } from '../lib/next';
import { Icon } from '../components/Icon';
import { Markdown } from '../components/Markdown';
import { Button, CopyButton, ErrorNote, Spinner, useToast } from '../components/ui';
import { cx, fmtDuration, speakSeconds, toLocalInput, uid, wordCount } from '../lib/util';
import type { Nav } from '../App';

const order: Column[] = ['idea', 'research', 'script', 'ready', 'posted'];
const atLeast = (c: Card, col: Column): Partial<Card> => (order.indexOf(c.column) < order.indexOf(col) ? { column: col } : {});

export function Studio({ id, initialStep, nav, back }: { id: string; initialStep?: string; nav: Nav; back(): void }) {
  const { data, updateCard, deleteCard, restoreCard } = useStore();
  const toast = useToast();
  const card = data.cards.find(c => c.id === id);
  const [step, setStep] = useState<Step>((initialStep as Step) || 'research');
  const [notesOpen, setNotesOpen] = useState(true);
  const toSettings = () => nav({ view: 'settings' });

  if (!card) return <div className="page"><p className="muted">This card was deleted.</p><Button onClick={back}>Go back</Button></div>;
  const up = (p: Partial<Card> | ((c: Card) => Partial<Card>)) => updateCard(card.id, p);
  const goNext = () => { const i = STEPS.findIndex(s => s.id === step); if (i < STEPS.length - 1) setStep(STEPS[i + 1].id); };
  const props = { card, up, goNext, toSettings };

  return (
    <div className="studio">
      <header className="studio-head">
        <Button icon="arrowLeft" onClick={back} title="Back" />
        <input className="title-input" value={card.title} onChange={e => up({ title: e.target.value })} aria-label="Title" />
        <select className="select-pill" value={card.format} onChange={e => up({ format: e.target.value as Format })} aria-label="Format">
          {FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select className={`select-pill col-${card.column}`} value={card.column} onChange={e => up({ column: e.target.value as Column })} aria-label="Stage">
          {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <Button icon="download" title="Export everything as Markdown" onClick={async () => { if (await window.kova.exportFile({ name: `${slug(card.title)}.md`, content: packageMd(card) })) toast('Exported'); }} />
        <Button icon="trash" title="Delete card" onClick={() => { const c = deleteCard(card.id); back(); if (c) toast('Card deleted', { label: 'Undo', run: () => restoreCard(c) }); }} />
      </header>
      <div className="studio-body">
        <nav className="rail">
          {STEPS.map((s, i) => (
            <button key={s.id} className={cx('rail-item', step === s.id && 'on', stepDone(card, s.id) && 'done')} onClick={() => setStep(s.id)}>
              <span className="rail-num">{stepDone(card, s.id) ? <Icon name="check" size={13} stroke={2.5} /> : i + 1}</span>
              <span className="rail-text"><b>{s.label}</b><small>{s.blurb}</small></span>
            </button>
          ))}
        </nav>
        <section className="step-pane" key={step}>
          {step === 'research' && <Research {...props} />}
          {step === 'hook' && <Hooks {...props} />}
          {step === 'script' && <Script {...props} />}
          {step === 'captions' && <Captions {...props} />}
          {step === 'titles' && <Titles {...props} />}
          {step === 'repurpose' && <Repurpose {...props} />}
          {step === 'publish' && <Publish {...props} />}
        </section>
        <aside className={cx('notes', !notesOpen && 'closed')}>
          <button className="notes-toggle" onClick={() => setNotesOpen(o => !o)} title={notesOpen ? 'Hide notes' : 'Show notes'}>
            <Icon name={notesOpen ? 'chevronRight' : 'chevronLeft'} size={14} />
          </button>
          {notesOpen && <>
            <h4>Your notes</h4>
            <p className="meta">Anything here is shared with the AI on every step: your take, a story, links, what you want people to feel.</p>
            <textarea value={card.notes} onChange={e => up({ notes: e.target.value })} placeholder="My angle on this is…" />
            {card.hooks?.chosen && <><h4>Chosen hook</h4><p className="quote">{card.hooks.chosen}</p></>}
          </>}
        </aside>
      </div>
    </div>
  );
}

type SP = { card: Card; up(p: Partial<Card> | ((c: Card) => Partial<Card>)): void; goNext(): void; toSettings(): void };

function StepHead({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return <div className="step-head"><div><h2>{title}</h2><p className="sub">{sub}</p></div><div className="step-actions">{children}</div></div>;
}
function NextBar({ show, label, onNext }: { show: boolean; label: string; onNext(): void }) {
  if (!show) return null;
  return <div className="next-bar"><span><Icon name="check" size={14} /> Saved to this card</span><Button variant="primary" icon="arrowRight" onClick={onNext}>{label}</Button></div>;
}

// ---------------- Research ----------------
function Research({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const [query, setQuery] = useState(card.research?.query || card.title);
  const [urls, setUrls] = useState('');
  const [showUrls, setShowUrls] = useState(false);
  const [phase, setPhase] = useState('');
  const [editing, setEditing] = useState(false);
  const [web, setWeb] = useState(true);
  const rid = useRef('');

  useEffect(() => window.kova.onResearchProgress(({ id, msg }) => { if (id === rid.current) setPhase(msg); }), []);

  const run = async () => {
    rid.current = uid();
    let sources: { url: string; title: string; text: string }[] = [];
    const list = urls.split(/\s+/).filter(u => /^https?:\/\//.test(u));
    if (web || list.length) {
      setPhase('Searching the web…');
      const r = await window.kova.gather({ id: rid.current, query: web ? query : undefined, urls: list, provider: data.settings.searchProvider, count: 5 });
      sources = r.sources;
      if (!r.ok || !sources.length) setPhase('Web search came back empty, so this brief uses the model\'s knowledge. Check anything marked (verify).');
      else setPhase(`Writing the brief from ${sources.length} sources…`);
    } else setPhase('Writing the brief…');
    const out = await gen.run(P.researchPrompt(data.profile, card, query, sources), { temperature: 0.3, maxTokens: 1600 });
    if (out) {
      up(c => ({ research: { query, brief: out, sources: sources.map(s => ({ url: s.url, title: s.title })), at: Date.now() }, ...atLeast(c, 'research') }));
      setPhase('');
    }
  };

  const brief = gen.busy || gen.text ? gen.text : card.research?.brief || '';
  const sources = card.research?.sources || [];
  const working = gen.busy || (!!phase && !gen.text && !gen.error && phase.endsWith('…'));

  return (
    <div className="step">
      <StepHead title="Research" sub="A short brief with key facts, a fresh angle and source links you can check before posting." />
      <div className="research-bar">
        <Icon name="search" size={16} />
        <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && !working && run()} placeholder="What do you need to know?" />
        <label className="check"><input type="checkbox" checked={web} onChange={e => setWeb(e.target.checked)} />Search web</label>
        {working ? <Button icon="stop" onClick={() => { gen.cancel(); setPhase(''); }}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={run}>{card.research ? 'Research again' : 'Research'}</Button>}
      </div>
      <button className="link-btn" onClick={() => setShowUrls(s => !s)}><Icon name="link" size={13} /> {showUrls ? 'Hide' : 'Add'} specific links to read</button>
      {showUrls && <textarea className="urls" rows={3} value={urls} onChange={e => setUrls(e.target.value)} placeholder="Paste article or video URLs, one per line. These are read first." />}
      {phase && <div className="phase">{working && <Spinner />}<span>{phase}</span></div>}
      <ErrorNote text={gen.error} onSettings={toSettings} />

      {brief && (
        <div className="doc">
          <div className="doc-tools">
            <span className="meta">{card.research && !gen.busy ? `Researched ${new Date(card.research.at).toLocaleDateString()}` : 'Writing…'}</span>
            <div>
              {!gen.busy && card.research && <Button size="sm" icon="edit" onClick={() => setEditing(e => !e)}>{editing ? 'Done' : 'Edit'}</Button>}
              <CopyButton text={brief} />
            </div>
          </div>
          {editing ? <textarea className="doc-edit" value={card.research!.brief} onChange={e => up({ research: { ...card.research!, brief: e.target.value } })} />
            : <Markdown text={brief} sources={sources} />}
          {sources.length > 0 && !gen.busy && (
            <div className="sources">
              <h4>Sources</h4>
              {sources.map((s, i) => (
                <button key={i} className="source" onClick={() => window.kova.openExternal(s.url)}>
                  <span className="src-n">{i + 1}</span>
                  <span><b>{s.title}</b><small>{new URL(s.url).hostname.replace(/^www\./, '')}</small></span>
                  <Icon name="external" size={13} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {!brief && !working && <div className="hint-card"><Icon name="info" size={16} /><p>Tip: add your own take in <b>Your notes</b> on the right. The brief and everything after it will use it.</p></div>}
      <NextBar show={!!card.research && !gen.busy} label="Next: Hooks" onNext={goNext} />
    </div>
  );
}

// ---------------- Hooks ----------------
function Hooks({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const [extra, setExtra] = useState('');
  const [own, setOwn] = useState('');
  const options = gen.busy || gen.text ? P.parseNumbered(gen.text) : card.hooks?.options || [];

  const run = async () => {
    const out = await gen.run(P.hooksPrompt(data.profile, card, extra), { temperature: 0.95, maxTokens: 900 });
    if (out) up(c => ({ hooks: { options: P.parseNumbered(out), chosen: c.hooks?.chosen } }));
  };
  const choose = (h: string) => up(c => ({ hooks: { options: c.hooks?.options || options, chosen: h }, ...atLeast(c, 'script') }));

  return (
    <div className="step">
      <StepHead title="Hook" sub="The first 3 seconds decide everything. Pick one, mix two, or write your own.">
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={run}>{options.length ? '10 more' : 'Write 10 hooks'}</Button>}
      </StepHead>
      <div className="inline-input">
        <Icon name="wand" size={15} />
        <input value={extra} onChange={e => setExtra(e.target.value)} placeholder="Optional direction: e.g. more controversial, mention students, start with a number" onKeyDown={e => e.key === 'Enter' && !gen.busy && run()} />
      </div>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {gen.busy && options.length === 0 && <div className="thinking"><Spinner /> Writing hooks in your voice…</div>}
      <div className="option-list">
        {options.map((h, i) => (
          <button key={i} className={cx('option', card.hooks?.chosen === h && 'chosen')} onClick={() => choose(h)}>
            <span className="opt-n">{i + 1}</span><span className="opt-text">{h}</span>
            <span className="opt-meta">{fmtDuration(speakSeconds(h))}</span>
            {card.hooks?.chosen === h ? <Icon name="check" size={16} className="ic-accent" /> : <span className="opt-use">Use</span>}
          </button>
        ))}
      </div>
      <div className="own-hook">
        <input value={own} onChange={e => setOwn(e.target.value)} placeholder="Or write / mix your own hook…" onKeyDown={e => { if (e.key === 'Enter' && own.trim()) { choose(own.trim()); setOwn(''); } }} />
        <Button disabled={!own.trim()} onClick={() => { choose(own.trim()); setOwn(''); }}>Use mine</Button>
      </div>
      {card.hooks?.chosen && !options.includes(card.hooks.chosen) && <div className="option chosen static"><span className="opt-n">★</span><span className="opt-text">{card.hooks.chosen}</span><Icon name="check" size={16} className="ic-accent" /></div>}
      <NextBar show={!!card.hooks?.chosen && !gen.busy} label="Next: Script" onNext={goNext} />
    </div>
  );
}

// ---------------- Script ----------------
const REFINES = ['Make it punchier', 'Make it shorter', 'More casual', 'Add a personal story', 'Stronger call to action', 'Simpler words', 'Add a surprising stat'];

function Script({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const [prev, setPrev] = useState<string | null>(null);
  const [instr, setInstr] = useState('');
  const [prompter, setPrompter] = useState(false);
  const f = FORMATS.find(x => x.id === card.format)!;

  const write = async () => {
    setPrev(card.script || null);
    const out = await gen.run(P.scriptPrompt(data.profile, card), { maxTokens: card.format === 'yt10' ? 3500 : 1400 });
    if (out) up(c => ({ script: out, ...atLeast(c, 'script') }));
  };
  const refine = async (how: string) => {
    if (!card.script) return;
    setPrev(card.script);
    const out = await gen.run(P.refinePrompt(data.profile, card, card.script, how), { maxTokens: card.format === 'yt10' ? 3500 : 1400 });
    if (out) up({ script: out });
    setInstr('');
  };
  const text = gen.busy ? gen.text : card.script || '';
  const words = wordCount(text);
  const secs = speakSeconds(text);
  const ratio = words / f.words;

  return (
    <div className="step">
      <StepHead title="Script" sub={`${f.label} · aim for about ${f.words} words (${fmtDuration(Math.round(f.words / 2.5))} spoken).`}>
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button> : <>
          {card.script && <Button icon="volume" onClick={() => setPrompter(true)}>Teleprompter</Button>}
          <Button variant={card.script ? 'ghost' : 'primary'} icon="sparkle" onClick={write}>{card.script ? 'Rewrite' : 'Write script'}</Button>
        </>}
      </StepHead>
      {!card.hooks?.chosen && !card.script && <div className="hint-card"><Icon name="info" size={16} /><p>No hook chosen yet. The script will still open strong, but picking a hook first gives you more control.</p></div>}
      <ErrorNote text={gen.error} onSettings={toSettings} />
      <div className={cx('editor', gen.busy && 'streaming')}>
        <textarea value={text} readOnly={gen.busy} onChange={e => up({ script: e.target.value })}
          placeholder="Write here, or let the AI draft it from your research and hook. You can edit every word." />
        <div className="editor-foot">
          <span className={cx('wc', ratio > 1.25 && 'warn', ratio < 0.6 && words > 0 && 'warn')}>
            {words} words · {fmtDuration(secs)} spoken
            {words > 0 && (ratio > 1.25 ? ' · too long for this format' : ratio < 0.6 ? ' · a bit short' : ' · good length')}
          </span>
          <div>
            {prev !== null && !gen.busy && <Button size="sm" icon="refresh" onClick={() => { up({ script: prev }); setPrev(null); }}>Undo AI change</Button>}
            <CopyButton text={text} />
          </div>
        </div>
      </div>
      {card.script && !gen.busy && (
        <div className="refine">
          <div className="chips">{REFINES.map(r => <button key={r} className="chip" onClick={() => refine(r.toLowerCase())}>{r}</button>)}</div>
          <div className="inline-input">
            <Icon name="wand" size={15} />
            <input value={instr} onChange={e => setInstr(e.target.value)} placeholder="Tell it what to change… e.g. “cut the second point, add my college example”" onKeyDown={e => e.key === 'Enter' && instr.trim() && refine(instr)} />
            <Button size="sm" variant="subtle" icon="send" disabled={!instr.trim()} onClick={() => refine(instr)} />
          </div>
        </div>
      )}
      <NextBar show={!!card.script && !gen.busy} label="Next: Captions" onNext={goNext} />
      {prompter && <Teleprompter text={card.script || ''} close={() => setPrompter(false)} />}
    </div>
  );
}

function Teleprompter({ text, close }: { text: string; close(): void }) {
  const [speed, setSpeed] = useState(40);
  const [running, setRunning] = useState(false);
  const [size, setSize] = useState(44);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!running) return;
    let last = performance.now(), raf = 0;
    const loop = (t: number) => { if (ref.current) ref.current.scrollTop += ((t - last) / 1000) * speed; last = t; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, speed]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === ' ') { e.preventDefault(); setRunning(r => !r); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [close]);
  const clean = text.split('\n').filter(l => !/^\s*\[(B-ROLL|CUT)/i.test(l)).join('\n').replace(/\[ON SCREEN:[^\]]*\]/gi, '').replace(/\(src \d+\)/g, '');
  return (
    <div className="prompter">
      <div className="prompter-text" ref={ref} style={{ fontSize: size }}><div className="prompter-pad" />{clean}<div className="prompter-pad" /></div>
      <div className="prompter-bar">
        <Button variant="primary" icon={running ? 'stop' : 'arrowRight'} onClick={() => setRunning(r => !r)}>{running ? 'Pause' : 'Start'}</Button>
        <label>Speed<input type="range" min={10} max={120} value={speed} onChange={e => setSpeed(+e.target.value)} /></label>
        <label>Size<input type="range" min={28} max={72} value={size} onChange={e => setSize(+e.target.value)} /></label>
        <span className="meta">Space to start/pause · Esc to close</span>
        <Button icon="x" onClick={close} />
      </div>
    </div>
  );
}

// ---------------- Captions ----------------
const LIMITS: Record<Platform, number> = { instagram: 2200, youtube: 5000, linkedin: 3000, x: 280, tiktok: 2200 };

function Captions({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const plats = card.platforms.length ? card.platforms : (['instagram'] as Platform[]);
  const [tab, setTab] = useState<Platform>(plats[0]);
  const live = gen.busy || gen.text ? P.parseCaptions(gen.text) : {};
  const caps = { ...card.captions, ...live };

  const run = async () => {
    const out = await gen.run(P.captionsPrompt(data.profile, card, plats), { maxTokens: 1800 });
    if (out) {
      const parsed = P.parseCaptions(out);
      up(c => ({ captions: { ...c.captions, ...parsed }, ...(c.script ? atLeast(c, 'ready') : {}) }));
    }
  };
  const togglePlat = (p: Platform) => up(c => ({ platforms: c.platforms.includes(p) ? c.platforms.filter(x => x !== p) : [...c.platforms, p] }));
  const current = caps[tab] || '';

  return (
    <div className="step">
      <StepHead title="Captions" sub="One click, every platform — each written for how that platform actually reads.">
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={run} disabled={!card.platforms.length}>{Object.keys(card.captions || {}).length ? 'Rewrite all' : 'Write captions'}</Button>}
      </StepHead>
      <div className="plat-pick">
        <span className="meta">Posting to</span>
        {PLATFORMS.map(p => <button key={p.id} className={cx('chip', card.platforms.includes(p.id) && 'on')} onClick={() => togglePlat(p.id)}>{p.label}</button>)}
      </div>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {!card.script && <div className="hint-card"><Icon name="info" size={16} /><p>Captions work best after the script is written — they'll match what you actually say.</p></div>}
      <div className="tabs">
        {plats.map(p => (
          <button key={p} className={cx('tab', tab === p && 'on')} onClick={() => setTab(p)}>
            {PLATFORMS.find(x => x.id === p)!.label}{caps[p] && <span className="tab-dot" />}
          </button>
        ))}
      </div>
      <div className={cx('editor', gen.busy && 'streaming')}>
        <textarea value={current} readOnly={gen.busy} placeholder="Generate, or write your own caption here."
          onChange={e => up(c => ({ captions: { ...c.captions, [tab]: e.target.value } }))} />
        <div className="editor-foot">
          <span className={cx('wc', current.length > LIMITS[tab] && 'warn')}>{current.length.toLocaleString()} / {LIMITS[tab].toLocaleString()} characters</span>
          <CopyButton text={current} label={`Copy ${PLATFORMS.find(x => x.id === tab)!.label}`} />
        </div>
      </div>
      <NextBar show={!!card.captions && Object.values(card.captions).some(Boolean) && !gen.busy} label="Next: Title & thumbnail" onNext={goNext} />
    </div>
  );
}

// ---------------- Titles ----------------
function Titles({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const options = gen.busy || gen.text ? P.parseTitles(gen.text) : card.titles?.options || [];
  const run = async () => {
    const out = await gen.run(P.titlesPrompt(data.profile, card), { temperature: 0.9, maxTokens: 700 });
    if (out) up({ titles: { options: P.parseTitles(out) } });
  };
  return (
    <div className="step">
      <StepHead title="Title & thumbnail" sub="The title earns the click; the thumbnail text adds what the title doesn't say.">
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={run}>{options.length ? 'New options' : 'Suggest 6'}</Button>}
      </StepHead>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {gen.busy && options.length === 0 && <div className="thinking"><Spinner /> Finding the click…</div>}
      <div className="thumb-grid">
        {options.map((o, i) => (
          <button key={i} className={cx('thumb-opt', card.titles?.chosen === i && 'chosen')} onClick={() => !gen.busy && up({ titles: { options, chosen: i } })}>
            <div className={`thumb thumb-${i % 6}`}><span>{o.thumb}</span></div>
            <b>{o.title}</b>
            <span className="meta">{o.title.length} chars{o.title.length > 60 ? ' · may be cut off' : ''}</span>
            {card.titles?.chosen === i && <span className="chosen-badge"><Icon name="check" size={12} stroke={2.5} /> Chosen</span>}
          </button>
        ))}
      </div>
      {card.titles?.chosen !== undefined && (
        <div className="chosen-row"><CopyButton text={options[card.titles.chosen]?.title || ''} label="Copy title" /><CopyButton text={options[card.titles.chosen]?.thumb || ''} label="Copy thumbnail text" /></div>
      )}
      <NextBar show={card.titles?.chosen !== undefined && !gen.busy} label="Next: Repurpose" onNext={goNext} />
    </div>
  );
}

// ---------------- Repurpose ----------------
function Repurpose({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const text = gen.busy || gen.text ? gen.text : card.repurpose || '';
  const run = async () => {
    const out = await gen.run(P.repurposePrompt(data.profile, card), { maxTokens: 2600 });
    if (out) up({ repurpose: out });
  };
  return (
    <div className="step">
      <StepHead title="Repurpose" sub="One piece of work, a week of posts: clips, a LinkedIn post, a thread, a carousel and a poll.">
        {gen.busy ? <Button icon="stop" onClick={gen.cancel}>Stop</Button>
          : <Button variant="primary" icon="sparkle" onClick={run} disabled={!card.script && !card.research}>{card.repurpose ? 'Redo' : 'Repurpose'}</Button>}
      </StepHead>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {!card.script && !card.research && <div className="hint-card"><Icon name="info" size={16} /><p>Write the script first — repurposing works from what you've already made.</p></div>}
      {text && <div className="doc"><div className="doc-tools"><span className="meta">{gen.busy ? 'Writing…' : 'Ready to use'}</span><CopyButton text={text} /></div><Markdown text={text} /></div>}
      <NextBar show={!!card.repurpose && !gen.busy} label="Next: Schedule" onNext={goNext} />
    </div>
  );
}

// ---------------- Publish ----------------
function preset(kind: 'tonight' | 'tomorrow' | 'weekend') {
  const d = new Date();
  if (kind === 'tonight') d.setHours(19, 0, 0, 0);
  if (kind === 'tomorrow') { d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0); }
  if (kind === 'weekend') { d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); d.setHours(11, 0, 0, 0); }
  return d.getTime();
}

function Publish({ card, up }: SP) {
  const toast = useToast();
  const checks: { label: string; ok: boolean }[] = [
    { label: 'Facts researched and sources checked', ok: !!card.research },
    { label: 'Hook chosen', ok: !!card.hooks?.chosen },
    { label: 'Script written', ok: !!card.script?.trim() },
    { label: 'Captions for every platform', ok: card.platforms.every(p => card.captions?.[p]) },
    { label: 'Title picked', ok: card.titles?.chosen !== undefined || !['yt10', 'short60'].includes(card.format) },
  ];
  const done = checks.filter(c => c.ok).length;
  return (
    <div className="step">
      <StepHead title={card.column === 'posted' ? 'Posted' : 'Schedule'} sub={card.column === 'posted' ? 'Write down what you learned — it makes your next idea better.' : 'Pick a time. You\'ll get a spoken reminder the day before and when it\'s time to post.'} />
      {card.column !== 'posted' ? (
        <div className="publish-grid">
          <div className="panel pad">
            <h4>When</h4>
            <input type="datetime-local" className="input" value={toLocalInput(card.scheduledAt)} onChange={e => up({ scheduledAt: e.target.value ? new Date(e.target.value).getTime() : undefined })} />
            <div className="chips">
              <button className="chip" onClick={() => up({ scheduledAt: preset('tonight') })}>Tonight 7 PM</button>
              <button className="chip" onClick={() => up({ scheduledAt: preset('tomorrow') })}>Tomorrow 6 PM</button>
              <button className="chip" onClick={() => up({ scheduledAt: preset('weekend') })}>Saturday 11 AM</button>
              {card.scheduledAt && <button className="chip" onClick={() => up({ scheduledAt: undefined })}>Clear</button>}
            </div>
            <div className="post-now">
              <Button variant="primary" icon="check" onClick={() => { up({ column: 'posted', postedAt: Date.now() }); toast('Marked as posted. Nice work.'); }}>I posted it</Button>
            </div>
          </div>
          <div className="panel pad">
            <h4>Pre-flight <span className="meta">{done}/{checks.length}</span></h4>
            <ul className="checklist">{checks.map(c => <li key={c.label} className={cx(c.ok && 'ok')}><Icon name={c.ok ? 'check' : 'x'} size={14} stroke={2.2} />{c.label}</li>)}</ul>
          </div>
        </div>
      ) : (
        <div className="panel pad results">
          <label className="field"><span className="field-label">Views / results</span>
            <input className="input" value={card.results?.views || ''} onChange={e => up({ results: { ...card.results, views: e.target.value } })} placeholder="e.g. 12.4k views, 380 saves" /></label>
          <label className="field"><span className="field-label">What worked? What would you change?</span>
            <textarea className="input" rows={4} value={card.results?.note || ''} onChange={e => up({ results: { ...card.results, note: e.target.value } })} placeholder="The hook landed, people asked about…" /></label>
          <Button onClick={() => up({ column: 'ready', postedAt: undefined })}>Move back to Ready</Button>
        </div>
      )}
    </div>
  );
}

// ---------------- export ----------------
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';
function packageMd(c: Card) {
  const f = FORMATS.find(x => x.id === c.format)!;
  const out = [`# ${c.title}`, `*${f.label}*${c.scheduledAt ? ` · scheduled ${new Date(c.scheduledAt).toLocaleString()}` : ''}`];
  if (c.notes) out.push('## Notes', c.notes);
  if (c.hooks?.chosen) out.push('## Hook', c.hooks.chosen);
  if (c.script) out.push('## Script', c.script);
  if (c.titles?.chosen !== undefined) { const t = c.titles.options[c.titles.chosen]; out.push('## Title', t.title, `Thumbnail text: **${t.thumb}**`); }
  if (c.captions) for (const [p, t] of Object.entries(c.captions)) if (t) out.push(`## Caption — ${PLATFORMS.find(x => x.id === p)?.label}`, t);
  if (c.research) out.push('## Research', c.research.brief, '### Sources', ...c.research.sources.map((s, i) => `${i + 1}. [${s.title}](${s.url})`));
  if (c.repurpose) out.push('## Repurpose', c.repurpose);
  return out.join('\n\n') + '\n';
}
