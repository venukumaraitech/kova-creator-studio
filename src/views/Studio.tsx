import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import * as P from '../lib/prompts';
import { COLUMNS, FORMATS, PLATFORMS, type Card, type Column, type Format, type Platform } from '../lib/types';
import { STEPS, nextAction, stepDone, type Step } from '../lib/next';
import { HOOK_FORMULAS, SCRIPT_STRUCTURES } from '../lib/formulas';
import { Icon } from '../components/Icon';
import { Markdown } from '../components/Markdown';
import { Button, CopyButton, ErrorNote, Menu, Spinner, useToast } from '../components/ui';
import { Teleprompter } from '../components/Teleprompter';
import { ResultsFromShot } from '../components/ScreenshotImport';
import { CompareHooks } from '../components/CompareHooks';
import { FocusMode } from '../components/FocusMode';
import { Mascot } from '../components/Mascot';
import { cx, fmtDuration, speakSeconds, timeAgo, toLocalInput, uid, wordCount } from '../lib/util';
import { packageMd, slug } from '../lib/exporter';
import type { Nav } from '../App';

const order: Column[] = ['idea', 'research', 'script', 'ready', 'posted'];
const atLeast = (c: Card, col: Column): Partial<Card> => (order.indexOf(c.column) < order.indexOf(col) ? { column: col } : {});

export function Studio({ id, initialStep, nav, back }: { id: string; initialStep?: string; nav: Nav; back(): void }) {
  const { data, updateCard, deleteCard, restoreCard, duplicateCard } = useStore();
  const toast = useToast();
  const card = data.cards.find(c => c.id === id);
  const [step, setStep] = useState<Step>(() => (initialStep as Step) || (card?.column === 'posted' ? 'publish' : card ? nextAction(card)?.step : undefined) || 'research');
  const [side, setSide] = useState<'notes' | 'chat' | null>(() => (window.innerWidth < 1280 ? null : 'notes'));
  const toSettings = () => nav({ view: 'settings' });
  const [focusing, setFocusing] = useState(false);

  // Alt+↑/↓ moves between steps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      setStep(s => { const i = STEPS.findIndex(x => x.id === s); return STEPS[Math.max(0, Math.min(STEPS.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].id; });
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  if (!card) return <div className="page"><p className="muted">This card was deleted.</p><Button onClick={back}>Go back</Button></div>;
  const up = (p: Partial<Card> | ((c: Card) => Partial<Card>)) => updateCard(card.id, p);
  const goNext = () => { const i = STEPS.findIndex(s => s.id === step); if (i < STEPS.length - 1) setStep(STEPS[i + 1].id); };
  const props = { card, up, goNext, toSettings, nav };
  const doneCount = STEPS.filter(s => stepDone(card, s.id)).length;
  const pillars = data.profile.pillars;

  return (
    <div className="studio">
      <header className="studio-head">
        <Button icon="arrowLeft" onClick={back} title="Back (Esc)" />
        <input className="title-input" value={card.title} onChange={e => up({ title: e.target.value })} aria-label="Title" />
        {pillars.length > 0 && (
          <select className="select-pill" value={card.pillar || ''} onChange={e => up({ pillar: e.target.value || undefined })} aria-label="Pillar"
            style={{ color: pillars.find(p => p.name === card.pillar)?.color }}>
            <option value="">No pillar</option>
            {pillars.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
        )}
        <select className="select-pill" value={card.format} onChange={e => up({ format: e.target.value as Format })} aria-label="Format">
          {FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select className={`select-pill col-${card.column}`} value={card.column} onChange={e => up({ column: e.target.value as Column })} aria-label="Stage">
          {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <Button icon="target" onClick={() => setFocusing(true)} title="Focus mode: just you and the script">Focus</Button>
        <div className="seg-icons">
          <button className={cx(side === 'notes' && 'on')} title="Notes" onClick={() => setSide(s => (s === 'notes' ? null : 'notes'))}><Icon name="edit" size={15} /></button>
          <button className={cx(side === 'chat' && 'on')} title="Ask Kova about this post" onClick={() => setSide(s => (s === 'chat' ? null : 'chat'))}><Icon name="chat" size={15} /></button>
        </div>
        <Menu trigger={open => <Button icon="dots" onClick={open} title="More" />} items={[
          { label: 'Export as Markdown', icon: 'download', run: async () => { if (await window.kova.exportFile({ name: `${slug(card.title)}.md`, content: packageMd(card) })) toast('Exported'); } },
          { label: 'Copy everything', icon: 'copy', run: () => { navigator.clipboard.writeText(packageMd(card)); toast('Copied to clipboard'); } },
          { label: 'Duplicate', icon: 'plus', run: () => { const c = duplicateCard(card.id); if (c) { toast('Duplicated'); nav({ view: 'card', id: c.id }); } } },
          'sep',
          { label: 'Delete', icon: 'trash', danger: true, run: () => { const c = deleteCard(card.id); back(); if (c) toast('Card deleted', { label: 'Undo', run: () => restoreCard(c) }); } },
        ]} />
      </header>
      <div className={cx('studio-body', !side && 'no-side')}>
        <nav className="rail">
          {STEPS.map((s, i) => (
            <button key={s.id} className={cx('rail-item', step === s.id && 'on', stepDone(card, s.id) && 'done')} onClick={() => setStep(s.id)}>
              <span className="rail-num">{stepDone(card, s.id) ? <Icon name="check" size={13} stroke={2.5} /> : i + 1}</span>
              <span className="rail-text"><b>{s.id === 'publish' && card.column === 'posted' ? 'Results' : s.label}</b><small>{s.id === 'publish' && card.column === 'posted' ? 'How it performed' : s.blurb}</small></span>
            </button>
          ))}
          <div className="rail-foot">
            <div className="mini-progress"><span style={{ width: `${(doneCount / STEPS.length) * 100}%` }} /></div>
            <span className="meta">{doneCount} of {STEPS.length} done · <kbd className="kbd">Alt</kbd> + <kbd className="kbd">↑↓</kbd></span>
          </div>
        </nav>
        <section className="step-pane" key={step}>
          {step === 'research' && <Research {...props} />}
          {step === 'hook' && <Hooks {...props} />}
          {step === 'script' && <Script {...props} />}
          {step === 'shoot' && <Shoot {...props} />}
          {step === 'captions' && <Captions {...props} />}
          {step === 'titles' && <Titles {...props} />}
          {step === 'repurpose' && <Repurpose {...props} />}
          {step === 'publish' && <Publish {...props} />}
        </section>
        {side === 'notes' && (
          <aside className="side">
            <div className="side-head"><h4>Your notes</h4><button className="x-btn" onClick={() => setSide(null)}><Icon name="x" size={14} /></button></div>
            <p className="meta">The AI reads this on every step: your take, a story, links, how you want people to feel.</p>
            <textarea value={card.notes} onChange={e => up({ notes: e.target.value })} placeholder="My angle on this is…" />
            {card.hooks?.chosen && <><h4>Chosen hook</h4><p className="quote">{card.hooks.chosen}</p></>}
          </aside>
        )}
        {side === 'chat' && <Chat card={card} up={up} close={() => setSide(null)} toSettings={toSettings} />}
      </div>
      {focusing && <FocusMode cardId={card.id} close={() => setFocusing(false)} />}
    </div>
  );
}

type SP = { card: Card; up(p: Partial<Card> | ((c: Card) => Partial<Card>)): void; goNext(): void; toSettings(): void; nav: Nav };

function StepHead({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return <div className="step-head"><div><h2>{title}</h2><p className="sub">{sub}</p></div><div className="step-actions">{children}</div></div>;
}
function NextBar({ show, label, onNext }: { show: boolean; label: string; onNext(): void }) {
  if (!show) return null;
  return <div className="next-bar"><span><Icon name="check" size={14} /> Saved to this card</span><Button variant="primary" icon="arrowRight" onClick={onNext}>{label}</Button></div>;
}
function GenButton({ busy, onStop, onRun, label, primary = true, disabled }: { busy: boolean; onStop(): void; onRun(): void; label: string; primary?: boolean; disabled?: boolean }) {
  return busy ? <Button icon="stop" onClick={onStop}>Stop</Button>
    : <Button variant={primary ? 'primary' : 'ghost'} icon="sparkle" onClick={onRun} disabled={disabled}>{label}</Button>;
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
    let note = '';
    if (web || list.length) {
      setPhase('Searching the web…');
      const r = await window.kova.gather({ id: rid.current, query: web ? query : undefined, urls: list, provider: data.settings.searchProvider, count: 5 });
      sources = r.sources;
      if (!r.ok || !sources.length) note = "Web search came back empty, so this brief uses the model's own knowledge. Check anything marked (verify).";
      setPhase(sources.length ? `Writing the brief from ${sources.length} sources…` : 'Writing the brief…');
    } else setPhase('Writing the brief…');
    const out = await gen.run(P.researchPrompt(data.profile, card, query, sources), { job: 'think', maxTokens: 1600 });
    if (out) {
      up(c => ({ research: { query, brief: out, sources: sources.map(s => ({ url: s.url, title: s.title })), at: Date.now() }, ...atLeast(c, 'research') }));
      setPhase(note);
    } else setPhase('');
  };

  const brief = gen.busy || gen.text ? gen.text : card.research?.brief || '';
  const sources = card.research?.sources || [];
  const working = gen.busy || (!!phase && phase.endsWith('…') && !gen.error);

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
      {showUrls && <textarea className="urls" rows={3} value={urls} onChange={e => setUrls(e.target.value)} placeholder="Paste article URLs, one per line. These are read first." />}
      {phase && <div className="phase">{working && <Spinner />}<span>{phase}</span></div>}
      <ErrorNote text={gen.error} onSettings={toSettings} />

      {brief ? (
        <div className="doc">
          <div className="doc-tools">
            <span className="meta">{card.research && !gen.busy ? `Researched ${timeAgo(card.research.at)}` : 'Writing…'}</span>
            <div>
              {!gen.busy && card.research && <Button size="sm" icon="edit" onClick={() => setEditing(e => !e)}>{editing ? 'Done' : 'Edit'}</Button>}
              <CopyButton text={brief} />
            </div>
          </div>
          {editing ? <textarea className="doc-edit" value={card.research!.brief} onChange={e => up({ research: { ...card.research!, brief: e.target.value } })} />
            : <Markdown text={brief} sources={sources} streaming={gen.busy} />}
          {sources.length > 0 && !gen.busy && (
            <div className="sources">
              <h4>Sources</h4>
              {sources.map((s, i) => (
                <button key={i} className="source" onClick={() => window.kova.openExternal(s.url)}>
                  <span className="src-n">{i + 1}</span>
                  <span><b>{s.title}</b><small>{hostname(s.url)}</small></span>
                  <Icon name="external" size={13} />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : !working && (
        <div className="step-empty">
          <div className="step-empty-art"><Icon name="globe" size={26} /></div>
          <b>Know your facts before you hit record</b>
          <p>One click searches the web, reads the top pages and gives you a brief with sources. Wrong stats are the fastest way to lose trust in the comments.</p>
          <div className="row-gap"><Button onClick={goNext}>Skip — I know this topic</Button></div>
        </div>
      )}
      <NextBar show={!!card.research && !gen.busy} label="Next: Hooks" onNext={goNext} />
    </div>
  );
}
const hostname = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

// ---------------- Hooks ----------------
function Hooks({ card, up, goNext, toSettings }: SP) {
  const { data, addLib } = useStore();
  const toast = useToast();
  const gen = useGenerate();
  const [tab, setTab] = useState<'ai' | 'formulas' | 'swipe'>('ai');
  const [extra, setExtra] = useState('');
  const [own, setOwn] = useState('');
  const [cat, setCat] = useState('All');
  const [comparing, setComparing] = useState(false);
  const ownRef = useRef<HTMLInputElement>(null);
  const options = gen.busy || gen.text ? P.parseNumbered(gen.text) : card.hooks?.options || [];
  const saved = data.library.filter(l => l.kind === 'hook');
  const savedSet = new Set(saved.map(s => s.text));

  const run = async () => {
    setTab('ai');
    const out = await gen.run(P.hooksPrompt(data.profile, card, extra), { job: 'write', boost: 0.15, maxTokens: 900 });
    if (out) up(c => ({ hooks: { options: P.parseNumbered(out), chosen: c.hooks?.chosen } }));
  };
  const choose = (h: string) => up(c => ({ hooks: { options: c.hooks?.options || options, chosen: h }, ...atLeast(c, 'script') }));
  const star = (h: string) => { addLib({ kind: 'hook', text: h, fromCard: card.id }); toast('Saved to your swipe file'); };
  const cats = ['All', ...Array.from(new Set(HOOK_FORMULAS.map(f => f.cat)))];

  return (
    <div className="step">
      <StepHead title="Hook" sub="The first 3 seconds decide everything. Pick one, mix two, or write your own.">
        {!gen.busy && <Button icon="board" onClick={() => setComparing(c => !c)} title="Write hooks with two models side by side">Compare</Button>}
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={run} label={options.length ? '10 more' : 'Write 10 hooks'} />
      </StepHead>
      {comparing && <CompareHooks card={card} onChoose={choose} close={() => setComparing(false)} />}
      <div className="subtabs">
        <button className={cx(tab === 'ai' && 'on')} onClick={() => setTab('ai')}><Icon name="sparkle" size={13} />AI hooks{options.length > 0 && <em>{options.length}</em>}</button>
        <button className={cx(tab === 'formulas' && 'on')} onClick={() => setTab('formulas')}><Icon name="wand" size={13} />Formulas<em>{HOOK_FORMULAS.length}</em></button>
        <button className={cx(tab === 'swipe' && 'on')} onClick={() => setTab('swipe')}><Icon name="star" size={13} />Swipe file{saved.length > 0 && <em>{saved.length}</em>}</button>
      </div>

      {tab === 'ai' && <>
        <div className="inline-input">
          <Icon name="wand" size={15} />
          <input value={extra} onChange={e => setExtra(e.target.value)} placeholder="Optional direction: more controversial, mention exams, start with a number…" onKeyDown={e => e.key === 'Enter' && !gen.busy && run()} />
        </div>
        <ErrorNote text={gen.error} onSettings={toSettings} />
        {gen.busy && options.length === 0 && <Skeleton rows={6} />}
        {!gen.busy && options.length === 0 && !gen.error && (
          <div className="step-empty compact"><p>Get 10 hooks written in your voice — or browse <a onClick={() => setTab('formulas')}>{HOOK_FORMULAS.length} proven formulas</a> that work without AI.</p></div>
        )}
        <div className="option-list">
          {options.map((h, i) => (
            <div key={i} className={cx('option', card.hooks?.chosen === h && 'chosen')} onClick={() => choose(h)} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && choose(h)}>
              <span className="opt-n">{i + 1}</span><span className="opt-text">{h}</span>
              <span className="opt-meta">{fmtDuration(speakSeconds(h))}</span>
              <button className={cx('star', savedSet.has(h) && 'on')} title="Save to swipe file" onClick={e => { e.stopPropagation(); if (!savedSet.has(h)) star(h); }}><Icon name="star" size={14} /></button>
              {card.hooks?.chosen === h ? <Icon name="check" size={16} className="ic-accent" /> : <span className="opt-use">Use</span>}
            </div>
          ))}
        </div>
      </>}

      {tab === 'formulas' && <>
        <div className="chips" style={{ marginBottom: 12 }}>{cats.map(c => <button key={c} className={cx('chip', cat === c && 'on')} onClick={() => setCat(c)}>{c}</button>)}</div>
        <div className="formula-list">
          {HOOK_FORMULAS.filter(f => cat === 'All' || f.cat === cat).map(f => (
            <button key={f.id} className="formula" onClick={() => { setOwn(f.text); ownRef.current?.focus(); setTimeout(() => { const i = f.text.indexOf('['); if (i >= 0) ownRef.current?.setSelectionRange(i, f.text.indexOf(']') + 1); }, 0); }}>
              <span className="angle">{f.cat}</span>
              <b>{f.text}</b>
              <small>e.g. {f.example}</small>
            </button>
          ))}
        </div>
      </>}

      {tab === 'swipe' && (
        saved.length === 0
          ? <div className="step-empty compact"><p>Star hooks you love (yours or ones you see in the wild) and they'll live here. The AI also studies them when writing new hooks.</p></div>
          : <div className="option-list">{saved.map(s => (
            <div key={s.id} className={cx('option', card.hooks?.chosen === s.text && 'chosen')} onClick={() => choose(s.text)} role="button" tabIndex={0}>
              <span className="opt-n"><Icon name="star" size={12} /></span><span className="opt-text">{s.text}</span><span className="opt-meta">{fmtDuration(speakSeconds(s.text))}</span><span />
              {card.hooks?.chosen === s.text ? <Icon name="check" size={16} className="ic-accent" /> : <span className="opt-use">Use</span>}
            </div>
          ))}</div>
      )}

      <div className="own-hook">
        <input ref={ownRef} value={own} onChange={e => setOwn(e.target.value)} placeholder="Write, mix or fill in a formula…  (fill the [brackets])" onKeyDown={e => { if (e.key === 'Enter' && own.trim()) { choose(own.trim()); setOwn(''); } }} />
        <Button disabled={!own.trim()} onClick={() => { choose(own.trim()); setOwn(''); }}>Use this hook</Button>
      </div>
      {own.includes('[') && <p className="meta" style={{ marginTop: 6 }}>Replace the parts in [brackets] with your topic.</p>}
      {card.hooks?.chosen && !options.includes(card.hooks.chosen) && tab === 'ai' && (
        <div className="option chosen static"><span className="opt-n">★</span><span className="opt-text">{card.hooks.chosen}</span><Icon name="check" size={16} className="ic-accent" /></div>
      )}
      <NextBar show={!!card.hooks?.chosen && !gen.busy} label="Next: Script" onNext={goNext} />
    </div>
  );
}

// ---------------- Script ----------------
const REFINES = ['Make it punchier', 'Make it shorter', 'More casual', 'Add a personal story', 'Stronger call to action', 'Simpler words', 'Add a surprising stat', 'Add more re-hooks'];

function Script({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const [instr, setInstr] = useState('');
  const [prompter, setPrompter] = useState(false);
  const [structure, setStructure] = useState('');
  const f = FORMATS.find(x => x.id === card.format)!;
  const versions = card.scriptVersions || [];

  const snapshot = (label: string) => {
    if (!card.script?.trim()) return;
    up(c => ({ scriptVersions: [{ text: c.script!, at: Date.now(), label }, ...(c.scriptVersions || [])].slice(0, 20) }));
  };
  const maxTokens = card.format === 'yt10' ? 3500 : 1400;
  const write = async () => {
    snapshot('Before rewrite');
    const st = SCRIPT_STRUCTURES.find(s => s.name === structure);
    const out = await gen.run(P.scriptPrompt(data.profile, card, st ? `${st.name}: ${st.beats.join(' → ')}` : ''), { maxTokens });
    if (out) up(c => ({ script: out, ...atLeast(c, 'script') }));
  };
  const refine = async (how: string) => {
    if (!card.script) return;
    snapshot(`Before “${how}”`);
    const out = await gen.run(P.refinePrompt(data.profile, card, card.script, how), { maxTokens });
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
        {!gen.busy && card.script && <Button icon="play" onClick={() => setPrompter(true)}>Teleprompter</Button>}
        {!gen.busy && versions.length > 0 && (
          <Menu trigger={open => <Button icon="history" onClick={open} title="Version history">{versions.length}</Button>}
            items={versions.map((v, i) => ({ label: `${v.label} · ${timeAgo(v.at)} · ${wordCount(v.text)}w`, icon: 'refresh' as const, run: () => { snapshot('Before restore'); up(c => ({ script: v.text, scriptVersions: (c.scriptVersions || []).filter((_, k) => k !== i) })); } }))} />
        )}
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={write} label={card.script ? 'Rewrite' : 'Write script'} primary={!card.script} />
      </StepHead>
      {!card.script && !gen.busy && (
        <div className="structure-pick">
          <span className="meta">Structure</span>
          <button className={cx('chip', !structure && 'on')} onClick={() => setStructure('')}>Best fit</button>
          {SCRIPT_STRUCTURES.map(s => <button key={s.name} className={cx('chip', structure === s.name && 'on')} title={s.beats.join(' → ')} onClick={() => setStructure(s.name)}>{s.name}</button>)}
        </div>
      )}
      {!card.hooks?.chosen && !card.script && <div className="hint-card"><Icon name="info" size={16} /><p>No hook chosen yet. The script will still open strong, but picking a hook first gives you more control.</p></div>}
      <ErrorNote text={gen.error} onSettings={toSettings} />
      <div className={cx('editor', gen.busy && 'streaming')}>
        <textarea value={text} readOnly={gen.busy} onChange={e => up({ script: e.target.value })}
          placeholder="Write here, or let the AI draft it from your research and hook. You can edit every word." />
        <div className="editor-foot">
          <span className={cx('wc', ratio > 1.25 && 'warn', ratio < 0.6 && words > 0 && 'warn')}>
            {words} words · {fmtDuration(secs)} spoken
            {words > 0 && !gen.busy && (ratio > 1.25 ? ' · too long for this format' : ratio < 0.6 ? ' · a bit short' : ' · good length')}
          </span>
          <div>
            {versions.length > 0 && !gen.busy && <Button size="sm" icon="refresh" onClick={() => up(c => ({ script: versions[0].text, scriptVersions: (c.scriptVersions || []).slice(1) }))}>Undo AI change</Button>}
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
      <NextBar show={!!card.script && !gen.busy} label="Next: Shoot plan" onNext={goNext} />
      {prompter && <Teleprompter scripts={[{ title: card.title, text: card.script || '' }]} close={() => setPrompter(false)} />}
    </div>
  );
}

// ---------------- Shoot ----------------
function Shoot({ card, up, goNext, toSettings }: SP) {
  const { data } = useStore();
  const gen = useGenerate();
  const [editing, setEditing] = useState(false);
  const text = gen.busy || gen.text ? gen.text : card.shotlist || '';
  const run = async () => { const out = await gen.run(P.shotlistPrompt(data.profile, card), { job: 'think', boost: 0.2, maxTokens: 1500 }); if (out) up({ shotlist: out }); };
  return (
    <div className="step">
      <StepHead title="Shoot plan" sub="Walk into recording knowing every shot, every B-roll clip and every text overlay.">
        {!gen.busy && card.shotlist && <Button icon="edit" onClick={() => setEditing(e => !e)}>{editing ? 'Done' : 'Edit'}</Button>}
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={run} label={card.shotlist ? 'Redo' : 'Plan the shoot'} disabled={!card.script} />
      </StepHead>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {!card.script && <div className="hint-card"><Icon name="info" size={16} /><p>Write the script first — the shot list follows it line by line.</p></div>}
      {text ? (
        <div className="doc">
          <div className="doc-tools"><span className="meta">{gen.busy ? 'Planning…' : 'Print it or keep it open while you film'}</span><CopyButton text={text} /></div>
          {editing ? <textarea className="doc-edit" value={card.shotlist} onChange={e => up({ shotlist: e.target.value })} /> : <Markdown text={text} checklist streaming={gen.busy} />}
        </div>
      ) : card.script && !gen.busy && (
        <div className="step-empty">
          <div className="step-empty-art"><Icon name="camera" size={26} /></div>
          <b>Film faster, re-shoot less</b>
          <p>Get a numbered shot list, the B-roll to grab, on-screen text in order, a simple setup and edit notes.</p>
          <div className="row-gap"><Button onClick={goNext}>Skip — I'll wing it</Button></div>
        </div>
      )}
      <NextBar show={!!card.shotlist && !gen.busy} label="Next: Captions" onNext={goNext} />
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
  useEffect(() => { if (!plats.includes(tab)) setTab(plats[0]); }, [plats, tab]);

  const run = async () => {
    const out = await gen.run(P.captionsPrompt(data.profile, card, plats), { maxTokens: 1800 });
    if (out) {
      const parsed = P.parseCaptions(out);
      up(c => ({ captions: { ...c.captions, ...parsed }, ...(c.script ? atLeast(c, 'ready') : {}) }));
    }
  };
  const togglePlat = (p: Platform) => up(c => ({ platforms: c.platforms.includes(p) ? c.platforms.filter(x => x !== p) : [...c.platforms, p] }));
  const current = caps[tab] || '';
  const tags = (current.match(/#\w+/g) || []).length;

  return (
    <div className="step">
      <StepHead title="Captions" sub="One click, every platform — each written for how that platform actually reads.">
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={run} label={Object.keys(card.captions || {}).length ? 'Rewrite all' : 'Write captions'} disabled={!card.platforms.length} />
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
          <span className={cx('wc', current.length > LIMITS[tab] && 'warn')}>{current.length.toLocaleString()} / {LIMITS[tab].toLocaleString()} characters{tags ? ` · ${tags} hashtag${tags > 1 ? 's' : ''}` : ''}</span>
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
    const out = await gen.run(P.titlesPrompt(data.profile, card), { job: 'write', boost: 0.1, maxTokens: 700 });
    if (out) up({ titles: { options: P.parseTitles(out) } });
  };
  const chosen = card.titles?.chosen;
  return (
    <div className="step">
      <StepHead title="Title & thumbnail" sub="The title earns the click; the thumbnail text adds what the title doesn't say.">
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={run} label={options.length ? 'New options' : 'Suggest 6'} />
      </StepHead>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {gen.busy && options.length === 0 && <div className="thumb-grid">{[0, 1, 2].map(i => <div key={i} className="thumb-opt skeleton-box" />)}</div>}
      {!gen.busy && options.length === 0 && !gen.error && (
        <div className="step-empty">
          <div className="step-empty-art"><Icon name="image" size={26} /></div>
          <b>Six title + thumbnail pairs, previewed</b>
          <p>Titles under 60 characters. Thumbnail text in 2–4 words that adds curiosity instead of repeating the title.</p>
          {!['yt10', 'short60'].includes(card.format) && <div className="row-gap"><Button onClick={goNext}>Skip — not needed for this format</Button></div>}
        </div>
      )}
      <div className="thumb-grid">
        {options.map((o, i) => (
          <div key={i} className={cx('thumb-opt', chosen === i && 'chosen')} role="button" tabIndex={0}
            onClick={() => !gen.busy && up({ titles: { options, chosen: i } })}>
            <div className={`thumb thumb-${i % 6}`}><span contentEditable={chosen === i && !gen.busy} suppressContentEditableWarning
              onClick={e => chosen === i && e.stopPropagation()}
              onBlur={e => { const next = [...options]; next[i] = { ...o, thumb: e.currentTarget.textContent || '' }; up({ titles: { options: next, chosen } }); }}>{o.thumb}</span></div>
            {chosen === i && !gen.busy
              ? <textarea className="title-edit" rows={2} value={o.title} onClick={e => e.stopPropagation()} onChange={e => { const next = [...options]; next[i] = { ...o, title: e.target.value }; up({ titles: { options: next, chosen } }); }} />
              : <b>{o.title}</b>}
            <span className={cx('meta', o.title.length > 60 && 'warn-text')}>{o.title.length} chars{o.title.length > 60 ? ' · may be cut off' : ''}{chosen === i ? ' · click text to edit' : ''}</span>
            {chosen === i && <span className="chosen-badge"><Icon name="check" size={12} stroke={2.5} /> Chosen</span>}
          </div>
        ))}
      </div>
      {chosen !== undefined && options[chosen] && (
        <div className="chosen-row"><CopyButton text={options[chosen].title} label="Copy title" /><CopyButton text={options[chosen].thumb} label="Copy thumbnail text" /></div>
      )}
      <NextBar show={chosen !== undefined && !gen.busy} label="Next: Repurpose" onNext={goNext} />
    </div>
  );
}

// ---------------- Repurpose ----------------
function parseClips(md: string): string[] {
  const sec = md.split(/^##\s+/m).find(s => /short clips/i.test(s.split('\n')[0]));
  if (!sec) return [];
  return sec.split('\n').slice(1).filter(l => /^\s*\d+[.)]/.test(l))
    .map(l => l.replace(/^\s*\d+[.)]\s*/, '').replace(/\*\*/g, '').replace(/^Hook:\s*/i, '').trim()).filter(Boolean);
}

function Repurpose({ card, up, goNext, toSettings }: SP) {
  const { data, addCard } = useStore();
  const toast = useToast();
  const gen = useGenerate();
  const [made, setMade] = useState<Set<number>>(new Set());
  const text = gen.busy || gen.text ? gen.text : card.repurpose || '';
  const clips = useMemo(() => (gen.busy ? [] : parseClips(text)), [text, gen.busy]);
  const run = async () => {
    const out = await gen.run(P.repurposePrompt(data.profile, card), { maxTokens: 2600 });
    if (out) up({ repurpose: out });
  };
  const makeCard = (i: number, clip: string) => {
    const title = (clip.match(/^["“]?([^"”.!?:]+[.!?]?)/)?.[1] || clip).slice(0, 80).trim();
    addCard({ title, format: 'short60', pillar: card.pillar, notes: `Clip from “${card.title}”:\n${clip}`, research: card.research });
    setMade(s => new Set(s).add(i));
    toast('Clip added to Ideas');
  };
  return (
    <div className="step">
      <StepHead title="Repurpose" sub="One piece of work, a week of posts: clips, a LinkedIn post, a thread, a carousel and a poll.">
        <GenButton busy={gen.busy} onStop={gen.cancel} onRun={run} label={card.repurpose ? 'Redo' : 'Repurpose'} disabled={!card.script && !card.research} />
      </StepHead>
      <ErrorNote text={gen.error} onSettings={toSettings} />
      {!card.script && !card.research && <div className="hint-card"><Icon name="info" size={16} /><p>Write the script first — repurposing works from what you've already made.</p></div>}
      {clips.length > 0 && (
        <div className="clip-cards">
          <h4>Turn clips into their own posts</h4>
          {clips.map((c, i) => (
            <div key={i} className="clip">
              <span>{c}</span>
              {made.has(i) ? <span className="meta"><Icon name="check" size={12} /> Added</span> : <Button size="sm" variant="subtle" icon="plus" onClick={() => makeCard(i, c)}>Make a card</Button>}
            </div>
          ))}
        </div>
      )}
      {text && <div className="doc"><div className="doc-tools"><span className="meta">{gen.busy ? 'Writing…' : 'Ready to use'}</span><CopyButton text={text} /></div><Markdown text={text} streaming={gen.busy} /></div>}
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
const num = (v: string) => (v.trim() === '' ? undefined : Math.max(0, Math.round(Number(v.replace(/[, ]/g, '').replace(/k$/i, '000')) || 0)));

function Publish({ card, up }: SP) {
  const toast = useToast();
  const checks: { label: string; ok: boolean }[] = [
    { label: 'Facts researched and sources checked', ok: !!card.research },
    { label: 'Hook chosen', ok: !!card.hooks?.chosen },
    { label: 'Script written', ok: !!card.script?.trim() },
    { label: 'Captions for every platform', ok: card.platforms.length > 0 && card.platforms.every(p => card.captions?.[p]) },
    { label: 'Title picked', ok: card.titles?.chosen !== undefined || !['yt10', 'short60'].includes(card.format) },
  ];
  const done = checks.filter(c => c.ok).length;
  const r = card.results || {};
  const eng = r.views ? ((r.likes || 0) + (r.comments || 0) + (r.shares || 0) + (r.saves || 0)) / r.views : 0;
  const setR = (k: keyof typeof r, v: string) => up(c => ({ results: { ...c.results, [k]: k === 'note' ? v : num(v) } }));

  return (
    <div className="step">
      <StepHead title={card.column === 'posted' ? 'Results' : 'Schedule'} sub={card.column === 'posted' ? "Drop in a screenshot of the post's insights, or type the numbers. Kova learns from your best posts and uses them in every future draft." : "Pick a time. You'll get a reminder the day before and when it's time to post."} />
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
              <Button variant="primary" icon="check" onClick={() => { up({ column: 'posted', postedAt: Date.now() }); toast('Posted! Come back in a few days to log results.'); }}>I posted it</Button>
              <span className="meta">Moves it to Posted and starts tracking.</span>
            </div>
          </div>
          <div className="panel pad">
            <h4>Pre-flight <span className="meta">{done}/{checks.length}</span></h4>
            <ul className="checklist">{checks.map(c => <li key={c.label} className={cx(c.ok && 'ok')}><Icon name={c.ok ? 'check' : 'x'} size={14} stroke={2.2} />{c.label}</li>)}</ul>
          </div>
        </div>
      ) : (
        <>
          {card.postedAt && Date.now() - card.postedAt < 36 * 3600e3 && !r.views && (
            <div className="posted-cheer"><Mascot mood="party" size={86} /><div><b>It's live! 🎉</b><p>Come back in about 2 days, screenshot the insights and drop them here. That's how Kova learns what works for you.</p></div></div>
          )}
          <ResultsFromShot card={card} onSaved={() => {}} />
          <div className="metric-grid">
            {(['views', 'reach', 'likes', 'comments', 'shares', 'saves', 'follows'] as const).map(k => (
              <label key={k} className="metric-input">
                <span>{k === 'follows' ? 'Follows' : k[0].toUpperCase() + k.slice(1)}</span>
                <input inputMode="numeric" value={r[k] !== undefined ? r[k]!.toLocaleString() : ''} placeholder="—" onChange={e => setR(k, e.target.value)} />
              </label>
            ))}
          </div>
          {r.views ? <p className="eng">Engagement rate <b>{(eng * 100).toFixed(1)}%</b> <span className="meta">{eng > 0.08 ? '· excellent' : eng > 0.04 ? '· solid' : '· room to grow'}</span></p> : null}
          <div className="panel pad results">
            <label className="field"><span className="field-label">What worked? What would you change next time?</span>
              <textarea className="input" rows={4} value={r.note || ''} onChange={e => setR('note', e.target.value)} placeholder="The hook landed — comments asked about… Next time I'd cut the intro." /></label>
            <Button onClick={() => up({ column: 'ready', postedAt: undefined })}>Move back to Ready</Button>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- Ask Kova ----------------
const STARTERS = ['Is this hook strong enough?', 'Give me 3 CTA options', 'What will people argue about in the comments?', 'Make a pinned comment', 'Suggest a trending audio mood'];

function Chat({ card, up, close, toSettings }: { card: Card; up: SP['up']; close(): void; toSettings(): void }) {
  const { data } = useStore();
  const gen = useGenerate();
  const [q, setQ] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const msgs = card.chat || [];
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, gen.text]);
  const send = async (text: string) => {
    if (!text.trim() || gen.busy) return;
    const next = [...msgs, { role: 'user' as const, content: text.trim(), at: Date.now() }];
    up({ chat: next }); setQ('');
    const out = await gen.run(P.chatPrompt(data.profile, card, next.slice(-12)), { job: 'chat', maxTokens: 900 });
    if (out) up(c => ({ chat: [...(c.chat || []), { role: 'assistant', content: out, at: Date.now() }] }));
  };
  return (
    <aside className="side chat">
      <div className="side-head"><h4><Icon name="chat" size={13} /> Ask Kova</h4>
        <div className="row-gap">{msgs.length > 0 && <button className="x-btn" title="Clear chat" onClick={() => up({ chat: [] })}><Icon name="trash" size={13} /></button>}<button className="x-btn" onClick={close}><Icon name="x" size={14} /></button></div></div>
      <div className="chat-log">
        {msgs.length === 0 && !gen.busy && (
          <div className="chat-empty">
            <p className="meta">Ask anything about this post. Kova sees your research, hook, script and captions.</p>
            {STARTERS.map(s => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
            {m.role === 'assistant' && <button className="bubble-copy" title="Copy" onClick={() => navigator.clipboard.writeText(m.content)}><Icon name="copy" size={12} /></button>}
          </div>
        ))}
        {gen.busy && <div className="bubble assistant">{gen.text ? <Markdown text={gen.text} streaming /> : <span className="typing"><i /><i /><i /></span>}</div>}
        <ErrorNote text={gen.error} onSettings={toSettings} />
        <div ref={endRef} />
      </div>
      <div className="chat-input">
        <textarea rows={2} value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about this post…"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q); } }} />
        {gen.busy ? <Button size="sm" icon="stop" onClick={gen.cancel} /> : <Button size="sm" variant="primary" icon="send" disabled={!q.trim()} onClick={() => send(q)} />}
      </div>
    </aside>
  );
}

function Skeleton({ rows = 4 }: { rows?: number }) {
  return <div className="option-list">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton-row" style={{ animationDelay: `${i * 80}ms` }} />)}</div>;
}
