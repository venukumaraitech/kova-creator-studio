import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';

/**
 * Kovi — Kova Studio's mascot. A soft, matte little robot with a glowing screen face
 * and a star antenna (the creative spark). Expressions live on the screen.
 * Alive: breathes, blinks, its face follows your cursor, squishes on hover and hops when clicked.
 * Pure SVG — crisp at any size, no image files.
 */
export type Mood = 'happy' | 'wave' | 'think' | 'party' | 'sleep' | 'wow' | 'focus';

const GLOW = '#EAF9FF';

export function Mascot({ mood = 'happy', size = 120, className = '', bob = false, alive = true, style }:
  { mood?: Mood; size?: number; className?: string; bob?: boolean; alive?: boolean; style?: CSSProperties }) {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [joy, setJoy] = useState(false);
  const m: Mood = joy ? 'party' : mood;

  // the face on the screen glances toward the cursor
  useEffect(() => {
    if (!alive || m === 'sleep') return;
    let raf = 0;
    const move = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.5);
        const d = Math.max(1, Math.hypot(dx, dy));
        const k = Math.min(1, d / 280);
        setLook({ x: (dx / d) * 4.5 * k, y: (dy / d) * 3 * k });
      });
    };
    window.addEventListener('mousemove', move);
    return () => { window.removeEventListener('mousemove', move); cancelAnimationFrame(raf); };
  }, [alive, m]);

  const hop = () => { if (!alive) return; setJoy(true); setTimeout(() => setJoy(false), 1500); };
  const fx = m === 'think' ? 3 : look.x, fy = m === 'think' ? -3 : look.y;
  const eye = { stroke: GLOW, strokeWidth: 3.6, strokeLinecap: 'round' as const, fill: 'none' };

  return (
    <svg ref={ref} className={`mascot mood-${m} ${alive ? 'alive' : ''} ${bob ? 'bob' : ''} ${joy ? 'jump' : ''} ${className}`}
      width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Kovi, the Kova mascot" onClick={hop} style={style}>
      <defs>
        {/* matte body: soft key light from top-left, darker falloff bottom-right */}
        <radialGradient id={id('body')} cx="34%" cy="26%" r="85%">
          <stop offset="0" stopColor="var(--m-hi, #EAF8FF)" />
          <stop offset=".42" stopColor="var(--m-body, #A8DCF2)" />
          <stop offset="1" stopColor="var(--m-lo, #6CB0D3)" />
        </radialGradient>
        <radialGradient id={id('ear')} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="var(--m-hi, #EAF8FF)" />
          <stop offset="1" stopColor="var(--m-lo, #6CB0D3)" />
        </radialGradient>
        <linearGradient id={id('screen')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B5878" />
          <stop offset="1" stopColor="#1C2C44" />
        </linearGradient>
        <linearGradient id={id('bezel')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5C8FAE" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity=".6" />
        </linearGradient>
        <radialGradient id={id('star')} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFF6C2" /><stop offset=".55" stopColor="var(--m-sun, #FFD84D)" /><stop offset="1" stopColor="#F1A800" />
        </radialGradient>
        <radialGradient id={id('floor')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#1B2A44" stopOpacity=".28" /><stop offset="1" stopColor="#1B2A44" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('sheen')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <filter id={id('glow')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <clipPath id={id('scr')}><rect x="39" y="52" width="62" height="45" rx="16" /></clipPath>
      </defs>

      <ellipse className="m-floor" cx="70" cy="129" rx="36" ry="6" fill={`url(#${id('floor')})`} />

      <g className="m-figure">
        {m === 'party' && <g className="m-confetti">
          <rect x="12" y="26" width="8" height="8" rx="2" fill="var(--m-sun,#FFD84D)" transform="rotate(20 16 30)" />
          <rect x="118" y="34" width="8" height="8" rx="2" fill="#FF8FD1" transform="rotate(-15 122 38)" />
          <circle cx="20" cy="58" r="4" fill="#B9A2FF" />
          <circle cx="124" cy="64" r="4" fill="#C8F560" />
          <path d="M106 16 l4 8 -8 -2z" fill="#8FD8FF" />
        </g>}

        {/* antenna: soft stem + glowing star */}
        <g className="m-antenna">
          <path d="M70 37 C70 30 69 24 71 17" fill="none" stroke="var(--m-lo, #6CB0D3)" strokeWidth="4.2" strokeLinecap="round" />
          <circle className="m-glow" cx="71" cy="12" r="12" fill="var(--m-sun,#FFD84D)" opacity=".28" />
          <path className="m-star" d="M71 3 l3.2 6.6 7.2 1 -5.2 5.1 1.2 7.2 -6.4 -3.4 -6.4 3.4 1.2 -7.2 -5.2 -5.1 7.2 -1z" fill={`url(#${id('star')})`} />
        </g>

        {/* side ears */}
        <ellipse cx="26" cy="88" rx="9" ry="16" fill={`url(#${id('ear')})`} />
        <ellipse cx="114" cy="88" rx="9" ry="16" fill={`url(#${id('ear')})`} />
        <ellipse cx="23.5" cy="82" rx="3" ry="6" fill="#fff" opacity=".55" />

        {/* body */}
        <g className="m-body">
          <path d="M70 34 C99 34 112 41 112 68 L112 97 C112 115 99 121 70 121 C41 121 28 115 28 97 L28 68 C28 41 41 34 70 34 Z" fill={`url(#${id('body')})`} />
          {/* ambient occlusion at the base + soft top sheen */}
          <ellipse cx="70" cy="116" rx="36" ry="7" fill="#2A5A80" opacity=".14" filter={`url(#${id('soft')})`} />
          <ellipse cx="54" cy="42" rx="20" ry="6" fill={`url(#${id('sheen')})`} opacity=".9" />

          {/* screen */}
          <rect x="37.5" y="50.5" width="65" height="48" rx="17.5" fill={`url(#${id('bezel')})`} />
          <rect x="39" y="52" width="62" height="45" rx="16" fill={`url(#${id('screen')})`} />
          <g clipPath={`url(#${id('scr')})`}>
            <path d="M39 52 h40 l-18 45 h-22z" fill="#fff" opacity=".06" />
            <rect className="m-scan" x="39" y="52" width="62" height="45" fill="#8FD8FF" opacity=".05" />
          </g>

          {/* face (glows on the screen) */}
          <g className="m-face" transform={`translate(${fx} ${fy})`} filter={`url(#${id('glow')})`}>
            <g className="m-eyes">
              {m === 'sleep' ? (
                <><path d="M52 73 h10" {...eye} /><path d="M78 73 h10" {...eye} /></>
              ) : m === 'wow' ? (
                <><circle cx="57" cy="71" r="4.6" {...eye} strokeWidth={3.2} /><circle cx="83" cy="71" r="4.6" {...eye} strokeWidth={3.2} /></>
              ) : m === 'party' ? (
                <>
                  <path d="M57 65 l1.9 4 4.3 .6 -3.1 3 .8 4.3 -3.9 -2 -3.9 2 .8 -4.3 -3.1 -3 4.3 -.6z" fill={GLOW} />
                  <path d="M83 65 l1.9 4 4.3 .6 -3.1 3 .8 4.3 -3.9 -2 -3.9 2 .8 -4.3 -3.1 -3 4.3 -.6z" fill={GLOW} />
                </>
              ) : m === 'think' ? (
                <><circle cx="57" cy="70" r="3.4" fill={GLOW} /><circle cx="83" cy="70" r="3.4" fill={GLOW} /></>
              ) : m === 'focus' ? (
                <><path d="M51 69 l11 3" {...eye} /><path d="M89 69 l-11 3" {...eye} /><circle cx="57" cy="75" r="2.6" fill={GLOW} /><circle cx="83" cy="75" r="2.6" fill={GLOW} /></>
              ) : (
                <><path d="M51 74 Q57 65.5 63 74" {...eye} /><path d="M77 74 Q83 65.5 89 74" {...eye} /></>
              )}
            </g>
            {/* mouth */}
            {m === 'wow'
              ? <ellipse cx="70" cy="85" rx="3.4" ry="4" fill="#FF6E98" />
              : m === 'sleep'
                ? <path d="M66 85 q4 2 8 0" stroke={GLOW} strokeWidth="2.6" strokeLinecap="round" fill="none" />
                : m === 'think'
                  ? <g fill={GLOW}><circle cx="64" cy="86" r="1.6" /><circle cx="70" cy="86" r="1.6" /><circle cx="76" cy="86" r="1.6" /></g>
                  : m === 'focus'
                    ? <path d="M65 85 h10" stroke={GLOW} strokeWidth="2.6" strokeLinecap="round" />
                    : <path d={m === 'party' || m === 'wave' ? 'M63 81 Q70 93 77 81 Z' : 'M65 82 Q70 89 75 82 Z'} fill="#FF6E98" />}
          </g>
          {/* glass glint over everything on the screen */}
          <path d="M45 58 Q50 54.5 58 54.5" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>

        {m === 'think' && <g className="m-thought" fill="var(--m-hi,#EAF8FF)" stroke="var(--m-lo,#6CB0D3)" strokeWidth="1.5"><circle cx="116" cy="44" r="3.5" /><circle cx="125" cy="31" r="5.5" /></g>}
        {m === 'sleep' && <text className="m-z" x="104" y="46" fontFamily="var(--display, sans-serif)" fontWeight="800" fontSize="17" fill="var(--m-lo,#6CB0D3)">z</text>}
      </g>
    </svg>
  );
}
