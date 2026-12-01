import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { useGenerate } from '../lib/ai';
import { hooksPrompt, parseNumbered } from '../lib/prompts';
import { BAD_MODELS, prettyName, rank } from '../lib/team';
import type { Card } from '../lib/types';
import { Button, ErrorNote, useToast } from './ui';
import { Icon } from './Icon';
import { cx } from '../lib/util';

/** Same hook prompt, two models, side by side. Pick the voice that sounds like you. */
export function CompareHooks({ card, onChoose, close }: { card: Card; onChoose(h: string): void; close(): void }) {
  const { data, setSettings, addLib } = useStore();
  const toast = useToast();
  const ids = useMemo(() => rank('write', data.settings.modelCache?.ids || []), [data.settings.modelCache]);
  const good = ids.filter(id => !BAD_MODELS.has(id));
  const [a, setA] = useState(good[0] || ids[0] || data.settings.model);
  const [b, setB] = useState(good[1] || good[0] || ids[0] || data.settings.model);
  const ga = useGenerate();
  const gb = useGenerate();
  const busy = ga.busy || gb.busy;

  const go = () => {
    const msgs = hooksPrompt(data.profile, card);
    ga.run(msgs, { job: 'write', boost: 0.15, maxTokens: 900, model: a });
    gb.run(msgs, { job: 'write', boost: 0.15, maxTokens: 900, model: b });
  };

  const col = (g: ReturnType<typeof useGenerate>, model: string, setModel: (v: string) => void, side: 'a' | 'b') => {
    const hooks = parseNumbered(g.text);
    return (
      <div className={`cmp-col cmp-${side}`}>
        <select className="input" value={model} onChange={e => setModel(e.target.value)} disabled={busy}>
          {ids.map(id => <option key={id} value={id}>{prettyName(id).name} · {prettyName(id).owner}</option>)}
        </select>
        <ErrorNote text={g.error} />
        <div className="cmp-list">
          {g.busy && hooks.length === 0 && <div className="skeleton-row" />}
          {hooks.map((h, i) => (
            <div key={i} className="cmp-hook" role="button" tabIndex={0} onClick={() => { onChoose(h); toast('Hook chosen'); }}>
              <span>{h}</span>
              <button className="star" title="Save to swipe file" onClick={e => { e.stopPropagation(); addLib({ kind: 'hook', text: h, fromCard: card.id }); toast('Saved to swipe file'); }}><Icon name="star" size={13} /></button>
            </div>
          ))}
        </div>
        {!g.busy && hooks.length > 0 && (
          <Button size="sm" variant="subtle" icon="check" onClick={() => { setSettings({ team: { ...data.settings.team, write: { ...data.settings.team.write, model } } }); toast(`${prettyName(model).name} is now your Writer`); }}>
            Make this my Writer
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="compare">
      <div className="cmp-head">
        <div><b>Compare writers</b><span className="meta">Same prompt, two models. Click a hook to use it.</span></div>
        <div className="row-gap">
          {busy ? <Button icon="stop" onClick={() => { ga.cancel(); gb.cancel(); }}>Stop</Button>
            : <Button variant="primary" icon="sparkle" onClick={go} disabled={!ids.length}>{ga.text ? 'Run again' : 'Write with both'}</Button>}
          <Button icon="x" onClick={close} title="Close compare" />
        </div>
      </div>
      {!ids.length ? <p className="meta">Connect NVIDIA in Settings first so Kova can load your models.</p> : (
        <div className={cx('cmp-cols')}>
          {col(ga, a, setA, 'a')}
          <span className="cmp-vs">VS</span>
          {col(gb, b, setB, 'b')}
        </div>
      )}
    </div>
  );
}
