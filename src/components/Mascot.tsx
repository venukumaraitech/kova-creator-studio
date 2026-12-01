import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';

/**
 * Kovi — Kova Studio's mascot. A soft, clay-toy buddy with a star antenna (the creative spark).
 * Alive: breathes, blinks, sways, follows your cursor with its eyes, squishes on hover and jumps when clicked.
 * Pure SVG (no images) so it stays crisp at every size and themes with CSS variables.
 */
export type Mood = 'happy' | 'wave' | 'think' | 'party' | 'sleep' | 'wow' | 'focus';

const INK = 'var(--m-ink, #1B1530)';

export function Mascot({ mood = 'happy', size = 120, className = '', bob = false, alive = true, style }:
  { mood?: Mood; size?: number; className?: string; bob?: boolean; alive?: boolean; style?: CSSProperties }) {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [joy, setJoy] = useState(false);
  const m: Mood = joy ? 'party' : mood;

  // eyes follow the cursor (gently, within the eye sockets)
  useEffect(() => {
    if (!alive || m === 'sleep' || m === 'focus') return;
    let raf = 0;
    const move = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.45);
        const d = Math.max(1, Math.hypot(dx, dy));
        const k = Math.min(1, d / 260);
        setLook({ x: (dx / d) * 3.2 * k, y: (dy / d) * 2.6 * k });
      });
    };
    window.addEventListener('mousemove', move);
    return () => { window.removeEventListener('mousemove', move); cancelAnimationFrame(raf); };
  }, [alive, m]);

  const jump = () => { if (!alive) return; setJoy(true); setTimeout(() => setJoy(false), 1400); };
  const ex = m === 'think' ? 3 : look.x, ey = m === 'think' ? -4 : look.y;
  const armUp = m === 'wave' || m === 'party';

  return (
    <svg ref={ref} className={`mascot mood-${m} ${alive ? 'alive' : ''} ${bob ? 'bob' : ''} ${joy ? 'jump' : ''} ${className}`}
      width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Kovi, the Kova mascot" onClick={jump} style={style}>
      <defs>
        <radialGradient id={id('body')} cx="38%" cy="30%" r="78%">
          <stop offset="0" stopColor="var(--m-hi, #E4DAFF)" />
          <stop offset=".45" stopColor="var(--m-body, #B9A2FF)" />
          <stop offset="1" stopColor="var(--m-lo, #7E62E8)" />
        </radialGradient>
        <radialGradient id={id('limb')} cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="var(--m-body, #B9A2FF)" />
          <stop offset="1" stopColor="var(--m-lo, #7E62E8)" />
        </radialGradient>
        <radialGradient id={id('star')} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFF4B8" /><stop offset=".5" stopColor="var(--m-sun, #FFD84D)" /><stop offset="1" stopColor="#F2A900" />
        </radialGradient>
        <radialGradient id={id('eye')} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#3A2F5C" /><stop offset="1" stopColor="#120D22" />
        </radialGradient>
        <radialGradient id={id('cheek')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--m-pink, #FF8FD1)" stopOpacity=".95" /><stop offset="1" stopColor="var(--m-pink, #FF8FD1)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('floor')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#000" stopOpacity=".28" /><stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".75" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".55" />
        </linearGradient>
      </defs>

      {/* contact shadow on the floor */}
      <ellipse className="m-floor" cx="70" cy="126" rx="34" ry="6" fill={`url(#${id('floor')})`} />

      <g className="m-figure">
        {m === 'party' && <g className="m-confetti">
          <rect x="12" y="22" width="8" height="8" rx="2" fill="var(--m-sun,#FFD84D)" stroke={INK} strokeWidth="1.5" transform="rotate(20 16 26)" />
          <rect x="118" y="30" width="8" height="8" rx="2" fill="var(--m-pink,#FF8FD1)" stroke={INK} strokeWidth="1.5" transform="rotate(-15 122 34)" />
          <circle cx="22" cy="52" r="4" fill="var(--m-lime,#C8F560)" stroke={INK} strokeWidth="1.5" />
          <circle cx="122" cy="60" r="4" fill="var(--m-sky,#8FD8FF)" stroke={INK} strokeWidth="1.5" />
          <path d="M104 14 l4 8 -8 -2z" fill="var(--m-lime,#C8F560)" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>}

        {/* antenna + glowing star */}
        <g className="m-antenna">
          <path d="M70 31 Q67 23 72 15" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
          <circle className="m-glow" cx="72" cy="11" r="11" fill="var(--m-sun,#FFD84D)" opacity=".25" />
          <path className="m-star" d="M72 2.5 l3.3 6.8 7.4 1.1 -5.4 5.2 1.3 7.4 -6.6 -3.5 -6.6 3.5 1.3 -7.4 -5.4 -5.2 7.4 -1.1z"
            fill={`url(#${id('star')})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        </g>

        {/* feet */}
        <ellipse cx="57" cy="115" rx="9.5" ry="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" />
        <ellipse cx="83" cy="115" rx="9.5" ry="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" />

        {/* arms */}
        <g className={armUp ? 'm-arm-l up' : 'm-arm-l'}>
          {armUp
            ? <rect x="17" y="46" width="14" height="30" rx="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" transform="rotate(-36 24 72)" />
            : <rect x="18" y="72" width="14" height="25" rx="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" transform="rotate(22 25 85)" />}
        </g>
        <g className="m-arm-r">
          {m === 'party'
            ? <rect x="109" y="46" width="14" height="30" rx="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" transform="rotate(36 116 72)" />
            : m === 'think'
              ? <rect x="95" y="80" width="14" height="22" rx="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" transform="rotate(-55 102 91)" />
              : <rect x="108" y="72" width="14" height="25" rx="7" fill={`url(#${id('limb')})`} stroke={INK} strokeWidth="3" transform="rotate(-22 115 85)" />}
        </g>

        {/* body: shaded clay with rim light + soft ambient occlusion at the bottom */}
        <g className="m-body">
          <path d="M28 64 C28 40 46 29 70 29 C94 29 112 40 112 64 L112 89 C112 107 97 117 70 117 C43 117 28 107 28 89 Z"
            fill={`url(#${id('body')})`} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M28 64 C28 40 46 29 70 29 C94 29 112 40 112 64 L112 89 C112 107 97 117 70 117 C43 117 28 107 28 89 Z"
            fill={`url(#${id('rim')})`} />
          <ellipse cx="70" cy="110" rx="30" ry="5" fill="#2A1A66" opacity=".12" />
          <path d="M39 55 C40 45 48 38 58 37" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="37" cy="63" r="2.2" fill="#fff" opacity=".8" />

          <ellipse className="m-cheek" cx="45" cy="80" rx="9" ry="5.5" fill={`url(#${id('cheek')})`} />
          <ellipse className="m-cheek" cx="95" cy="80" rx="9" ry="5.5" fill={`url(#${id('cheek')})`} />

          {m === 'sleep' ? (
            <g stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M50 68 Q56 73 62 68" /><path d="M78 68 Q84 73 90 68" />
            </g>
          ) : m === 'party' ? (
            <g stroke={INK} strokeWidth="3.4" strokeLinecap="round" fill="none">
              <path d="M50 70 Q56 61 62 70" /><path d="M78 70 Q84 61 90 70" />
            </g>
          ) : m === 'focus' ? (
            <g fill={INK}>
              <path d="M50 66 Q56 63 62 66 L62 69 Q56 67 50 69Z" /><path d="M78 66 Q84 63 90 66 L90 69 Q84 67 78 69Z" />
            </g>
          ) : (
            <g className="m-eyes">
              {[56, 84].map(cx => (
                <g key={cx} transform={`translate(${ex} ${ey})`}>
                  <ellipse cx={cx} cy="66" rx={m === 'wow' ? 6.8 : 5.6} ry={m === 'wow' ? 8.4 : 7.2} fill={`url(#${id('eye')})`} />
                  <ellipse cx={cx + 1.8} cy="62.6" rx="2.2" ry="2.6" fill="#fff" />
                  <circle cx={cx - 1.6} cy="69.6" r="1.1" fill="#fff" opacity=".75" />
                </g>
              ))}
            </g>
          )}

          {m === 'wow'
            ? <ellipse cx="70" cy="86" rx="4.6" ry="5.6" fill="#3A1030" stroke={INK} strokeWidth="2" />
            : m === 'party' || m === 'wave'
              ? <g><path d="M61 81 Q70 94 79 81 Z" fill="#3A1030" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" /><path d="M65 87 Q70 90.5 75 87 Q70 85 65 87Z" fill="#FF7AA8" /></g>
              : m === 'think'
                ? <path d="M64 84 Q71 88 77 82" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
                : m === 'sleep'
                  ? <circle cx="70" cy="85" r="2.4" fill={INK} />
                  : <path d="M63 81 Q66.5 86 70 82 Q73.5 86 77 81" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />}
        </g>

        {m === 'think' && <g className="m-thought" fill="#fff" stroke={INK} strokeWidth="2"><circle cx="116" cy="40" r="3.5" /><circle cx="125" cy="27" r="5.5" /></g>}
        {m === 'sleep' && <text className="m-z" x="104" y="44" fontFamily="var(--display, sans-serif)" fontWeight="800" fontSize="17" fill={INK}>z</text>}
      </g>
    </svg>
  );
}
