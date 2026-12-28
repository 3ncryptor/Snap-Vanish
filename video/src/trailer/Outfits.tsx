import type { ReactNode } from 'react';

export type Outfit = 'mystic' | 'dragon' | 'wizard' | 'hero';
interface Costume { readonly top: string; readonly topDark: string; readonly behind?: ReactNode; readonly body: ReactNode; readonly head: ReactNode }
const STAR = 'M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4Z';

/** Our own legends. Each is drawn over the intern, on the same grid as the person. */
export const OUTFITS: Record<Outfit, Costume> = {
  mystic: {
    top: '#3a2f7d', topDark: '#f0b9a0',
    body: <g fill="#ffe9c9">
      <path d="M-62 120 L-26 460 L26 460 L62 120 L34 132 L0 190 L-34 132Z" fill="#f08a7c" />
      {[[-118, 210, 1.3], [-150, 300, 0.9], [-88, 330, 1], [116, 220, 1], [152, 310, 1.3], [92, 340, 0.8]].map(([x, y, s]) => <path key={x} d={STAR} transform={`translate(${x} ${y}) scale(${s})`} />)}
      {[220, 262, 304].map((y, i) => <circle key={y} cx={0} cy={y} r={12 + i * 3} />)}
    </g>,
    head: <g>
      <path d="M-70 -62 C-60 -86 60 -86 70 -62 L66 -40 C40 -58 -40 -58 -66 -40Z" fill="#f08a7c" />
      <path d="M0 -84 C-60 -88 -84 -120 -70 -158 C-56 -128 -30 -114 0 -114 C30 -114 56 -128 70 -158 C84 -120 60 -88 0 -84Z" fill="#ffe9c9" /><path d={STAR} transform="translate(0 -138) scale(1.4)" fill="#f4b52e" />
      {[-1, 1].map((side) => <g key={side} fill="#ffe9c9"><circle cx={side * 54} cy={36} r={5} /><circle cx={side * 44} cy={47} r={4} /><circle cx={side * 62} cy={49} r={4} /></g>)}
    </g>,
  },
  dragon: {
    top: '#86c94c', topDark: '#5f9e30',
    behind: <g fill="#5f9e30">{[-1, 1].map((side) => <path key={side} transform={`scale(${side} 1)`} d="M96 190 C150 60 220 40 292 34 C270 74 276 104 290 140 C250 134 236 160 238 196 C206 184 186 208 184 240Z" />)}</g>,
    body: <g><path d="M-62 118 C-84 220 -80 340 -70 460 H70 C80 340 84 220 62 118 C40 142 -40 142 -62 118Z" fill="#fff0c4" /><path d="M-74 200 H74 M-78 252 H78 M-79 304 H79" stroke="#e6cf8c" strokeWidth={6} /></g>,
    head: <g>
      <path d="M-58 -112 C-104 -130 -112 -166 -96 -196 C-84 -168 -58 -160 -30 -138Z M58 -112 C104 -130 112 -166 96 -196 C84 -168 58 -160 30 -138Z" fill="#fff0c4" />
      <path d="M-22 -138 L0 -186 L22 -138Z" fill="#e2604f" />
      <path fillRule="evenodd" d="M-108 -10 C-112 -190 112 -190 108 -10 C108 74 72 122 0 126 C-72 122 -108 74 -108 -10Z M-72 -14 C-70 -76 70 -76 72 -14 C74 50 42 92 0 92 C-42 92 -74 50 -72 -14Z" fill="#86c94c" />
      {[-46, -16, 16, 46].map((x) => <path key={x} d={`M${x - 13} ${-62 + Math.abs(x) * 0.2} L${x} ${-38 + Math.abs(x) * 0.2} L${x + 13} ${-62 + Math.abs(x) * 0.2}Z`} fill="#fffdf8" />)}
      {[-1, 1].map((side) => <g key={side}><circle cx={side * 48} cy={-106} r={19} fill="#fffdf8" /><circle cx={side * 44} cy={-103} r={9} fill="#2a2233" /></g>)}
    </g>,
  },
  wizard: {
    top: '#8d3f63', topDark: '#f4b52e',
    body: <g><path d="M-58 122 C-90 160 -96 220 -86 260 L-40 226 L0 270 L40 226 L86 260 C96 220 90 160 58 122 C44 158 -44 158 -58 122Z" fill="#f4b52e" /><rect x={-150} y={270} width={54} height={54} rx={6} fill="#4fb3bf" transform="rotate(-8 -123 297)" /><path d="M-146 280 l8 8 M-108 312 l8 8" stroke="#fffdf8" strokeWidth={5} /></g>,
    head: <g>
      <path d="M-82 14 C-60 22 -44 40 0 40 C44 40 60 22 82 14" fill="none" stroke="#5a2740" strokeWidth={4} />
      <path d="M-58 42 C-30 30 -14 42 0 46 C14 42 30 30 58 42 C70 96 46 150 24 206 C16 178 6 190 -4 226 C-14 186 -26 184 -34 196 C-54 140 -68 90 -58 42Z" fill="#e9e4dc" /><path d="M-22 58 Q0 74 22 58" stroke="#5a2740" strokeWidth={6} strokeLinecap="round" fill="none" />
      <path d="M-74 -44 C-62 -106 -38 -142 6 -160 C42 -174 90 -166 116 -130 C86 -138 72 -124 70 -108 C70 -86 76 -62 80 -44Z" fill="#4fb3bf" />
      <path d="M-56 -86 L-16 -96 L-10 -60 L-62 -54Z" fill="#f08a7c" /><path d="M14 -132 L50 -140 L52 -104 L20 -98Z" fill="#f4b52e" /><path d="M-56 -86 L-16 -96 M14 -132 L50 -140" stroke="#fffdf8" strokeWidth={4} strokeDasharray="8 7" />
      <path d="M-128 -36 C-70 -70 70 -70 132 -36 C76 -22 -72 -22 -128 -36Z" fill="#2f8791" /><circle cx={118} cy={-124} r={13} fill="#f4b52e" />
    </g>,
  },
  hero: {
    top: '#f4b52e', topDark: '#d9447f',
    behind: <path d="M-90 126 C-210 190 -250 330 -262 470 L262 470 C250 330 210 190 90 126Z" fill="#d9447f" />,
    body: <g><path d="M-100 128 C-60 172 60 172 100 128 L74 116 C40 146 -40 146 -74 116Z" fill="#d9447f" /><rect x={-46} y={190} width={92} height={66} rx={16} fill="#fffdf8" /><path d="M-10 204 h20 M0 204 v38 M-10 242 h20" stroke="#d9447f" strokeWidth={12} strokeLinecap="round" /></g>,
    head: null,
  },
};
/** Sits under the eyes, so the look on the face still shows. */
export const HeroMask = <path d="M-80 -22 C-50 -36 -20 -28 0 -14 C20 -28 50 -36 80 -22 C80 14 56 34 32 32 C16 30 8 20 0 14 C-8 20 -16 30 -32 32 C-56 34 -80 14 -80 -22Z" fill="#d9447f" />;
