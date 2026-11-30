import type { Card } from './types';
import type { IconName } from '../components/Icon';

export type Step = 'research' | 'hook' | 'script' | 'shoot' | 'captions' | 'titles' | 'repurpose' | 'publish';
export const STEPS: { id: Step; label: string; icon: IconName; blurb: string }[] = [
  { id: 'research', label: 'Research', icon: 'globe', blurb: 'Facts and sources you can trust' },
  { id: 'hook', label: 'Hook', icon: 'hook', blurb: 'The first 3 seconds' },
  { id: 'script', label: 'Script', icon: 'script', blurb: 'Written for the ear' },
  { id: 'shoot', label: 'Shoot plan', icon: 'camera', blurb: 'Shot list and B-roll' },
  { id: 'captions', label: 'Captions', icon: 'caption', blurb: 'One per platform' },
  { id: 'titles', label: 'Title & thumbnail', icon: 'image', blurb: 'The click' },
  { id: 'repurpose', label: 'Repurpose', icon: 'repeat', blurb: 'One idea, a week of posts' },
  { id: 'publish', label: 'Schedule', icon: 'calendar', blurb: 'Plan it and post it' },
];

export function stepDone(c: Card, s: Step): boolean {
  switch (s) {
    case 'research': return !!c.research?.brief;
    case 'hook': return !!c.hooks?.chosen;
    case 'script': return !!c.script?.trim();
    case 'shoot': return !!c.shotlist;
    case 'captions': return !!c.captions && Object.values(c.captions).some(Boolean);
    case 'titles': return c.titles?.chosen !== undefined;
    case 'repurpose': return !!c.repurpose;
    case 'publish': return !!c.scheduledAt || c.column === 'posted';
  }
}

export function progress(c: Card) {
  const core: Step[] = ['research', 'hook', 'script', 'captions', 'titles'];
  return core.filter(s => stepDone(c, s)).length / core.length;
}

/** The single most useful next thing to do for this card. */
export function nextAction(c: Card): { step: Step; label: string } | null {
  if (c.column === 'posted') return null;
  if (!c.research?.brief) return { step: 'research', label: 'Research the facts' };
  if (!c.hooks?.chosen) return { step: 'hook', label: 'Pick a hook' };
  if (!c.script?.trim()) return { step: 'script', label: 'Draft the script' };
  if (!c.captions || !Object.values(c.captions).some(Boolean)) return { step: 'captions', label: 'Write captions' };
  if (c.titles?.chosen === undefined && ['yt10', 'short60', 'reel30'].includes(c.format)) return { step: 'titles', label: 'Choose a title' };
  if (!c.scheduledAt) return { step: 'publish', label: 'Schedule it' };
  return { step: 'publish', label: 'Post it' };
}

/** Column that matches how far the card actually is. */
export function suggestedColumn(c: Card): Card['column'] {
  if (c.column === 'posted') return 'posted';
  if (stepDone(c, 'captions') && stepDone(c, 'script')) return 'ready';
  if (stepDone(c, 'hook') || stepDone(c, 'script')) return 'script';
  if (stepDone(c, 'research')) return 'research';
  return 'idea';
}
