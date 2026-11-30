import { useEffect, useRef } from 'react';
import { useStore } from './store';
import { FORMATS, type Card } from './types';

export function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1; u.pitch = 1;
    const v = speechSynthesis.getVoices().find(v => /en(-|_)(IN|GB|US)/.test(v.lang) && /natural|neural|google|samantha|aria|zira/i.test(v.name))
      || speechSynthesis.getVoices().find(v => v.lang.startsWith('en'));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* speech not available */ }
}

const kind = (c: Card) => FORMATS.find(f => f.id === c.format)!.label.replace(/^\S+\s/, '').toLowerCase();

/** Checks every minute: day-before heads-up and time-to-post nudges, spoken + system notification. */
export function useReminders() {
  const { data, markReminded } = useStore();
  const ref = useRef(data);
  ref.current = data;
  const mark = useRef(markReminded);
  mark.current = markReminded;

  useEffect(() => {
    const tick = () => {
      const d = ref.current;
      if (!d.settings.reminders) return;
      const now = Date.now();
      const name = d.profile.name.split(' ')[0];
      for (const c of d.cards) {
        // 2 days after posting: nudge to log results (once)
        if (c.column === 'posted' && c.postedAt && !c.results?.views && now - c.postedAt > 2 * 86400e3 && now - c.postedAt < 14 * 86400e3) {
          const k = `${c.id}:results`;
          if (!d.reminded[k]) {
            window.kova.notify({ title: 'How did it do?', body: `Log the numbers for "${c.title}" so Kova learns what works for you.` });
            mark.current(k);
          }
        }
        if (!c.scheduledAt || c.column === 'posted') continue;
        const until = c.scheduledAt - now;
        const dayKey = `${c.id}:day:${c.scheduledAt}`;
        const nowKey = `${c.id}:now:${c.scheduledAt}`;
        if (until > 0 && until < 24 * 3600e3 && !d.reminded[dayKey]) {
          const ready = c.column === 'ready';
          const when = new Date(c.scheduledAt).getDate() === new Date().getDate() ? 'today' : 'tomorrow';
          const line = ready
            ? `${name ? name + ', ' : ''}${when}'s ${kind(c)} "${c.title}" is ready.`
            : `${name ? name + ', ' : ''}${when}'s ${kind(c)} "${c.title}" still needs work. It's in ${c.column}.`;
          window.kova.notify({ title: ready ? 'Ready to post' : 'Heads up', body: line });
          if (d.settings.voice) speak(line);
          mark.current(dayKey);
        }
        if (until <= 0 && until > -3600e3 && !d.reminded[nowKey]) {
          const line = `Time to post "${c.title}".`;
          window.kova.notify({ title: 'Time to post', body: line });
          if (d.settings.voice) speak(line);
          mark.current(nowKey);
        }
      }
    };
    const first = setTimeout(tick, 4000);
    const t = setInterval(tick, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);
}
