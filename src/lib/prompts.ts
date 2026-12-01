import { FORMATS, PLATFORMS, type AppData, type Card, type Platform, type Profile } from './types';

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

const fmt = (c: Card) => FORMATS.find(f => f.id === c.format)!;

/** What has worked for this creator, from posts they logged results for. Appended to the system prompt. */
export function learnings(d: AppData): string {
  const posted = d.cards.filter(c => c.column === 'posted' && c.results?.views);
  if (posted.length < 2) return '';
  const top = [...posted].sort((a, b) => (b.results!.views || 0) - (a.results!.views || 0)).slice(0, 3);
  const lines = top.map(c => `- "${c.title}" (${FORMATS.find(f => f.id === c.format)!.label}, ${c.results!.views!.toLocaleString()} views)${c.hooks?.chosen ? ` — hook: "${c.hooks.chosen}"` : ''}${c.results?.note ? ` — creator's lesson: ${c.results.note}` : ''}`);
  return `\nTheir best-performing posts so far (learn from what made these work):\n${lines.join('\n')}`;
}

let LEARN = '';
let SAVED_HOOKS: string[] = [];
/** Called by the app whenever data changes so every prompt includes current learnings. */
export function setContext(d: AppData) {
  LEARN = learnings(d);
  SAVED_HOOKS = d.library.filter(l => l.kind === 'hook').slice(0, 8).map(l => l.text);
}

/** Code-mixed language styles creators actually speak. Written in Roman script. */
export const LANG_RULES: Record<string, string> = {
  Hinglish: `Write in Hinglish: Hindi mixed with English, ONLY in Roman (English) letters, the way young Indian creators talk on Reels and YouTube.
- Hindi sentence flow and verbs, English for nouns, tech words, brand names and numbers. Good: "Ye 3 AI tools main daily use karta hoon, aapka half time bach jayega." Avoid formal/shuddh Hindi.
- Consistent casual spellings: hai, hoon, kar lo, matlab, sach bolun toh, simple si baat hai.
- Address the viewer as "aap" unless the tone is clearly friend-to-friend ("tum", "bhai").
- Never translate brand names or everyday English words (exam, project, resume, salary).
- CTAs like "Save kar lo, exam se pehle kaam aayega." / "Follow karo, aur aise tips ke liye."`,
  Tenglish: `Write in Tenglish: Telugu mixed with English, ONLY in Roman (English) letters, the way young Telugu creators in Hyderabad and Vijayawada talk on Reels and YouTube.
- Telugu sentence flow and verbs, English for nouns, tech words, brand names and numbers. Good: "Ee 3 AI tools nenu daily use chestha, mee time half save avtundi." Avoid formal textbook Telugu.
- Spell Telugu phonetically and consistently, no symbols: chestha, chesko, avtundi, ante, asalu, inka, kada, chudandi, cheppali.
- Address the viewer as "meeru". Use "nuvvu", "ra" or "mama" only for a clearly casual, friend-to-friend tone.
- Natural fillers: "asalu", "nijam cheppali ante", "simple ga cheppali ante".
- Never translate brand names or everyday English words (exam, project, resume, salary, interview).
- Hooks sound like speech: "Ee trick evaru cheppaledu asalu…" CTAs: "Save chesukondi, tarvata use avtundi." / "Follow avvandi, inka ilanti tips kosam."
- If a Telugu word would confuse people, use the English word. Clarity beats purity.`,
  Tanglish: `Write in Tanglish: Tamil mixed with English, ONLY in Roman (English) letters, the way young Tamil creators in Chennai talk on Reels and YouTube.
- Tamil sentence flow and verbs, English for nouns, tech words, brand names and numbers. Avoid formal written Tamil.
- Consistent casual spellings: naan, neenga, romba, konjam, sollunga, paarunga, pannunga.
- Address the viewer as "neenga" unless the tone is clearly casual ("nee", "machan", "da").
- Never translate brand names or everyday English words.
- CTAs like "Save pannunga, exam munnadi use aagum." / "Follow pannunga, innum idhu maadhiri tips ku."`,
};

export function styleRules(p: Profile): string {
  const st = p.style || { lang: 'English', emoji: 'some', spice: 'bold', rules: '' };
  const lang = LANG_RULES[st.lang] || `Language: ${p.language || 'English'}.`;
  const emoji = { none: 'No emojis anywhere.', some: 'No emojis in scripts or hooks; a few are fine in captions.', lots: 'Emojis are welcome in captions and on-screen text — keep scripts readable aloud.' }[st.emoji];
  const spice = {
    safe: 'Tone: friendly and safe. No controversy.',
    bold: 'Tone: confident and opinionated. Take a clear stance.',
    spicy: 'Tone: spicy. Strong contrarian takes and pattern-breaking hooks that spark comments — but never hateful, never false, never punching down.',
  }[st.spice];
  return [lang, emoji, spice, st.rules.trim() && `The creator's house rules — always follow these, they override anything else:\n${st.rules.trim()}`].filter(Boolean).join('\n');
}

export function system(p: Profile): string {
  const past = p.pastScripts.filter(s => s.trim()).map((s, i) => `--- Past script ${i + 1} ---\n${s.trim()}`).join('\n\n');
  return [
    `You are the creative partner of a content creator${p.name ? ` named ${p.name}` : ''}${p.handle ? ` (${p.handle})` : ''}.`,
    `Your job: help them make content that gets watched to the end and actually helps their audience. You write like a sharp human creator, never like a corporate AI.`,
    p.niche && `Niche: ${p.niche}`,
    p.audience && `Audience: ${p.audience}`,
    p.tone && `Their tone of voice: ${p.tone}`,
    p.doSay && `Words, phrases and habits they like: ${p.doSay}`,
    p.dontSay && `Never use: ${p.dontSay}`,
    styleRules(p),
    p.pillars.length > 0 && `Their content pillars: ${p.pillars.map(x => x.name).join(', ')}.`,
    past && `Here are scripts they wrote. Match this voice, rhythm and sentence length closely:\n\n${past}`,
    LEARN,
    `Rules: no filler intros ("In today's video…", "Hey guys"), no hashtags unless asked, no clichés like "game-changer", "unlock", "dive in", "delve", "in the ever-evolving world". Be concrete: numbers, names, examples. Short sentences. Output only what is asked — no preamble, no closing remarks.`,
  ].filter(Boolean).join('\n');
}

const ctx = (c: Card) => {
  const parts = [`Topic: ${c.title}`, `Format: ${fmt(c).label} (${fmt(c).desc})`];
  if (c.pillar) parts.push(`Content pillar: ${c.pillar}`);
  if (c.notes.trim()) parts.push(`Creator's notes: ${c.notes.trim()}`);
  if (c.research?.brief) parts.push(`Research brief:\n${c.research.brief}`);
  if (c.hooks?.chosen) parts.push(`Chosen hook: ${c.hooks.chosen}`);
  return parts.join('\n\n');
};

export function ideasPrompt(p: Profile, recent: string[], seed: string, pillar = ''): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `Suggest 10 fresh content ideas${seed ? ` around: "${seed}"` : ' for my niche'}${pillar ? ` for my content pillar "${pillar}"` : ''}.\n` +
        (recent.length ? `Topics I've already covered (don't repeat, but build on what worked):\n- ${recent.join('\n- ')}\n` : '') +
        `Mix the angles: myth-busting, a personal story, a how-to, a comparison, a hot take, a trend reaction, a mistake to avoid.\n` +
        `Format each idea EXACTLY as one line:\nIDEA: <punchy working title> | ANGLE: <angle type> | WHY: <one sentence on why my audience would care right now>\nNo other text.`,
    },
  ];
}

export function researchPrompt(p: Profile, c: Card, query: string, sources: { url: string; title: string; text: string }[]): Msg[] {
  const src = sources.map((s, i) => `[${i + 1}] ${s.title}\nURL: ${s.url}\n${s.text.slice(0, 3500)}`).join('\n\n');
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `Write a research brief for a ${fmt(c).label} about: "${c.title}". Research question: "${query}".\n\n` +
        (sources.length
          ? `Use ONLY the sources below. Cite every fact, number or quote with its source number like [2]. If sources disagree, say so. If something important is missing, say what to verify.\n\nSOURCES:\n${src}\n\n`
          : `No web sources were available. Write from general knowledge, and mark every specific number or claim with (verify) so the creator checks it before posting.\n\n`) +
        `Use this structure in Markdown:\n## The one-line takeaway\n## Key facts\n(5–8 bullets, each with a citation)\n## Surprising angle\n(the thing most creators would miss)\n## Real examples\n## Watch out\n(claims that are shaky, outdated or commonly misunderstood)`,
    },
  ];
}

export function hooksPrompt(p: Profile, c: Card, extra = ''): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n\nWrite 10 opening hooks for this ${fmt(c).label}. Each must stop the scroll in under 3 seconds when spoken aloud, sound like me, and promise something the content actually delivers. ` +
        `Vary the style: bold claim, question, number, story opener, "stop doing X", contrarian, curiosity gap, relatable pain, result-first, pattern interrupt.` +
        (extra ? `\nExtra direction: ${extra}` : '') +
        (SAVED_HOOKS.length ? `\nHooks from my swipe file that I love (match their energy, don't copy them):\n- ${SAVED_HOOKS.join('\n- ')}` : '') +
        `\nOutput exactly 10 lines, numbered "1." to "10.", hook text only.`,
    },
  ];
}

export function scriptPrompt(p: Profile, c: Card, structure = ''): Msg[] {
  const f = fmt(c);
  const shape: Record<string, string> = {
    reel30: 'HOOK (0–3s) → the problem → 2–3 fast value beats → payoff → one-line CTA. Mark beats with [ON SCREEN: …] text cues and [B-ROLL: …] where visuals help.',
    short60: 'HOOK (0–3s) → context → 3 value beats → payoff/twist → CTA. Add [ON SCREEN: …] and [B-ROLL: …] cues.',
    yt10: 'Cold open hook (first 30s with a promise and a loop) → intro of stakes → 4–6 sections with headers and timestamps → re-hooks between sections → recap → CTA. Add [B-ROLL: …] cues and [CUT] marks.',
    carousel: 'Slide 1: hook. Slides 2–8: one idea per slide, max 25 words each. Final slide: CTA. Label each "SLIDE n:".',
    linkedin: 'A 2-line hook before the "see more" fold, then short paragraphs with white space, a personal angle, a concrete lesson, and a question to drive comments.',
    thread: 'Post 1 is the hook. 6–9 posts, each under 270 characters, numbered "1/". Final post: summary and CTA.',
  };
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n\nWrite the full ${f.label} script, around ${f.words} spoken words. Structure: ${shape[c.format]}\n` +
        (structure ? `Follow this storytelling structure for the body: ${structure}.\n` : '') +
        `${c.hooks?.chosen ? 'Open with the chosen hook (you may tighten it).' : 'Open with a strong hook.'} Use facts from the research brief where relevant, keeping any [n] citations off the spoken lines (put them in brackets at the end of a line as (src n)). Write for the ear: short sentences, contractions, natural pauses.`,
    },
  ];
}

export function refinePrompt(p: Profile, c: Card, current: string, instruction: string): Msg[] {
  return [
    { role: 'system', content: system(p) },
    { role: 'user', content: `${ctx(c)}\n\nHere is the current script:\n\n${current}\n\nRewrite it with this change: ${instruction}.\nKeep what already works. Return the full rewritten script only.` },
  ];
}

export function captionsPrompt(p: Profile, c: Card, platforms: Platform[]): Msg[] {
  const rules: Record<Platform, string> = {
    instagram: 'first line is a hook that works without the video; 3–6 short lines; a save/share CTA; then 5–8 targeted hashtags on the last line (mix of broad and niche).',
    youtube: 'description: 2 keyword-rich opening lines, a 3-bullet "In this video", a CTA to subscribe, then 3–5 hashtags.',
    linkedin: 'a professional-but-human post: 2-line hook, a short insight, a takeaway list, a question for comments, max 3 hashtags.',
    x: 'one post under 270 characters with a hook and no more than 1 hashtag.',
    tiktok: 'one punchy line plus 3–5 hashtags, under 150 characters.',
  };
  const list = platforms.map(pl => `### ${PLATFORMS.find(x => x.id === pl)!.label}\nRules: ${rules[pl]}`).join('\n');
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n${c.script ? `\nScript:\n${c.script}\n` : ''}\nWrite a caption for each platform below. Emojis are allowed here, sparingly. ` +
        `Output each one under its exact heading line ("### Instagram" etc.) and nothing else.\n\n${list}`,
    },
  ];
}

export function titlesPrompt(p: Profile, c: Card): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n${c.script ? `\nScript:\n${c.script.slice(0, 3000)}\n` : ''}\nGive 6 title + thumbnail-text pairs. Titles: under 60 characters, curiosity + clear payoff, no clickbait that the content doesn't deliver. ` +
        `Thumbnail text: 2–4 words, BIG idea, must NOT repeat the title.\nOutput exactly 6 lines in this format:\nTITLE: <title> | THUMB: <thumbnail text>`,
    },
  ];
}

export function repurposePrompt(p: Profile, c: Card): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n\nSource script:\n${c.script || '(no script yet — use the research brief)'}\n\n` +
        `Turn this into a week of content. In Markdown:\n## 5 Short clips\nFor each: a hook line, the 20–40s idea, and which part of the source it comes from.\n` +
        `## LinkedIn post\nReady to paste.\n## X thread\n5–7 numbered posts.\n## Carousel outline\n7 slides, one line each.\n## Community post / Story poll\nOne question that sparks replies.`,
    },
  ];
}

const cleanLine = (l: string) => l.replace(/^\s*(\d+[.):]|[-*•])\s+/, '').replace(/\*\*/g, '').replace(/^["“'](.*)["”']$/, '$1').trim();

/** Numbered list → items. Falls back to bullets or plain lines if a model ignores the format. */
export function parseNumbered(text: string): string[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const numbered = lines.filter(l => /^\d+[.):]\s+/.test(l));
  const pick = numbered.length >= 3 ? numbered
    : lines.filter(l => /^[-*•]\s+/.test(l)).length >= 3 ? lines.filter(l => /^[-*•]\s+/.test(l))
    : lines.filter(l => !/^#|:$/.test(l) && l.length > 8 && l.length < 220);
  return pick.map(cleanLine).filter(Boolean);
}
export function parseIdeas(text: string) {
  if (!/IDEA:/i.test(text)) return parseNumbered(text).map(t => { const [title, why] = t.split(/\s[—–-]\s|:\s/); return { title: title.trim(), angle: '', why: (why || '').trim() }; });
  return text.split('\n').filter(l => /IDEA:/i.test(l)).map(l => {
    const g = (k: string) => (l.match(new RegExp(`${k}:\\s*([^|]+)`, 'i'))?.[1] || '').trim().replace(/^\*+|\*+$/g, '');
    return { title: g('IDEA'), angle: g('ANGLE'), why: g('WHY') };
  }).filter(i => i.title);
}
export function parseTitles(text: string) {
  if (!/TITLE:/i.test(text)) {
    // fallback: "Title — THUMB" / "Title | THUMB"
    return text.split('\n').map(cleanLine).filter(l => /\s[|—–-]\s/.test(l)).map(l => {
      const [title, thumb] = l.split(/\s[|—–-]\s/);
      return { title: title.trim(), thumb: (thumb || '').replace(/^thumb(nail)?( text)?:\s*/i, '').trim() };
    }).filter(t => t.title).slice(0, 8);
  }
  return text.split('\n').filter(l => /TITLE:/i.test(l)).map(l => ({
    title: (l.match(/TITLE:\s*([^|]+)/i)?.[1] || '').trim().replace(/^["*]+|["*]+$/g, ''),
    thumb: (l.match(/THUMB:\s*(.+)$/i)?.[1] || '').trim().replace(/^["*]+|["*]+$/g, ''),
  })).filter(t => t.title);
}
export function parseCaptions(text: string): Partial<Record<Platform, string>> {
  const out: Partial<Record<Platform, string>> = {};
  const parts = text.split(/^#{2,3}\s*/m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const head = part.slice(0, nl).trim().toLowerCase();
    const body = part.slice(nl + 1).replace(/^Rules:.*$/im, '').trim();
    const pl = PLATFORMS.find(p => head.startsWith(p.label.toLowerCase()) || (p.id === 'x' && /^(x|twitter)/.test(head)));
    if (pl) out[pl.id] = body;
  }
  return out;
}

export function shotlistPrompt(p: Profile, c: Card): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `${ctx(c)}\n\nScript:\n${c.script || '(no script yet)'}\n\n` +
        `Plan the shoot for a solo creator filming on a phone. In Markdown:\n` +
        `## Shot list\nA numbered list. Each: what's on camera (A-roll talking head or B-roll), framing (close-up / medium / screen recording / overhead), and the script line it covers.\n` +
        `## B-roll to capture\nBullets — things to film or screen-record.\n## On-screen text\nThe exact text overlays in order.\n` +
        `## Setup\nLocation, lighting and props in 3–5 bullets, using things a student already has.\n## Edit notes\nCuts, zooms, sound effects and music mood. Keep it practical.`,
    },
  ];
}

export function chatPrompt(p: Profile, c: Card, history: { role: string; content: string }[]): Msg[] {
  const parts = [ctx(c)];
  if (c.script) parts.push(`Current script:\n${c.script}`);
  if (c.captions) parts.push(`Captions:\n${Object.entries(c.captions).map(([k, v]) => `${k}: ${v}`).join('\n')}`);
  return [
    { role: 'system', content: system(p) + `\n\nYou are helping with one specific post. Everything about it so far:\n\n${parts.join('\n\n')}\n\nAnswer briefly and concretely. When you suggest new copy, give it ready to paste.` },
    ...history.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
  ];
}

export function insightsPrompt(p: Profile, rows: string): Msg[] {
  return [
    { role: 'system', content: system(p) },
    {
      role: 'user', content:
        `Here are my posted pieces with results:\n${rows}\n\nAct as my content strategist. In Markdown, short and specific:\n` +
        `## What's working\n3 patterns (formats, topics, hook styles) backed by the numbers.\n## What to stop\n1–2 things.\n` +
        `## Next 5 posts\nFive concrete ideas that double down on what works, each with a hook.`,
    },
  ];
}
