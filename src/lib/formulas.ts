// Proven hook formulas. Usable with no AI: pick one, fill the blanks.
export interface Formula { id: string; cat: string; text: string; example: string }

export const HOOK_FORMULAS: Formula[] = [
  { id: 'f1', cat: 'Curiosity', text: "Nobody talks about [thing], but it's the reason [result].", example: "Nobody talks about sleep, but it's the reason your code has bugs." },
  { id: 'f2', cat: 'Curiosity', text: 'I tried [thing] for [time]. Here\'s what happened.', example: "I used only AI to study for 30 days. Here's what happened." },
  { id: 'f3', cat: 'Curiosity', text: "This is the [thing] I wish I knew [earlier moment].", example: 'This is the GitHub trick I wish I knew in first year.' },
  { id: 'f4', cat: 'Curiosity', text: "There's a reason [group] never [action].", example: "There's a reason toppers never re-read notes." },
  { id: 'f5', cat: 'Contrarian', text: 'Stop [common habit]. Do this instead.', example: 'Stop watching 3-hour tutorials. Do this instead.' },
  { id: 'f6', cat: 'Contrarian', text: "[Popular belief] is wrong. Here's why.", example: "\"Learn one language deeply\" is wrong. Here's why." },
  { id: 'f7', cat: 'Contrarian', text: "Unpopular opinion: [take].", example: 'Unpopular opinion: you don\'t need a laptop to learn to code.' },
  { id: 'f8', cat: 'Contrarian', text: "You don't need [expensive thing] to [result].", example: "You don't need a paid course to get an internship." },
  { id: 'f9', cat: 'Number', text: '[N] [things] that feel illegal to know.', example: '5 AI tools that feel illegal to know as a student.' },
  { id: 'f10', cat: 'Number', text: 'I [result] in [short time]. Here are the [N] steps.', example: 'I built a portfolio in one weekend. Here are the 4 steps.' },
  { id: 'f11', cat: 'Number', text: '[N]% of [group] get this wrong.', example: '90% of students write their resume wrong.' },
  { id: 'f12', cat: 'Pain', text: 'If you [frustration], watch this.', example: "If you forget everything after exams, watch this." },
  { id: 'f13', cat: 'Pain', text: "POV: you [relatable situation].", example: 'POV: your code works and you have no idea why.' },
  { id: 'f14', cat: 'Pain', text: "The reason you're still [stuck state] isn't [obvious cause].", example: "The reason you're not getting interviews isn't your skills." },
  { id: 'f15', cat: 'Story', text: '[Time] ago, I [low point]. Today, [high point].', example: 'Two years ago I failed DSA. Today I teach it to 50k people.' },
  { id: 'f16', cat: 'Story', text: 'My [person] told me [quote]. They were right.', example: 'My senior told me "build, don\'t watch." He was right.' },
  { id: 'f17', cat: 'Story', text: "The worst [mistake] I made as a [role].", example: 'The worst mistake I made as a fresher.' },
  { id: 'f18', cat: 'Result first', text: 'This [small thing] saved me [big result].', example: 'This one prompt saved me 10 hours a week.' },
  { id: 'f19', cat: 'Result first', text: "Here's exactly how I [impressive result].", example: "Here's exactly how I got my first freelance client." },
  { id: 'f20', cat: 'Comparison', text: '[A] vs [B]: which one should you actually use?', example: 'Cursor vs Copilot: which one should students actually use?' },
  { id: 'f21', cat: 'Comparison', text: '[Beginner] does [X]. [Pro] does [Y].', example: 'Beginners ask ChatGPT for code. Pros ask it for bugs.' },
  { id: 'f22', cat: 'Pattern interrupt', text: 'Wait — don\'t [action] yet.', example: "Wait — don't buy that course yet." },
  { id: 'f23', cat: 'Pattern interrupt', text: 'Save this before [deadline/event].', example: 'Save this before your next placement test.' },
  { id: 'f24', cat: 'Pattern interrupt', text: "I'm going to show you [thing] in [short time].", example: "I'm going to teach you Git in 60 seconds." },
];

export const SCRIPT_STRUCTURES = [
  { name: 'Problem → Agitate → Solve', beats: ['Hook: name the problem', 'Agitate: why it hurts / costs them', 'Solve: your fix in 2–3 steps', 'Proof: a result or example', 'CTA'] },
  { name: 'Story → Lesson', beats: ['Hook: the moment it went wrong', 'Context in 1 line', 'The turning point', 'The lesson they can use', 'CTA'] },
  { name: 'List', beats: ['Hook with the number', 'Item 1 (strongest)', 'Item 2', 'Item 3 (surprise)', 'Recap + CTA'] },
  { name: 'Myth → Truth', beats: ['Hook: state the myth', 'Why people believe it', "What's actually true (with proof)", 'What to do instead', 'CTA'] },
  { name: 'Tutorial', beats: ['Hook: the end result', 'What you need', 'Step 1', 'Step 2', 'Step 3', 'Show the result + CTA'] },
];
