import type { FC, ReactNode } from 'react';
import type { ArmProps } from './Hand';
import { Arm } from './Hand';
import type { Outfit } from './Outfits';
import { HeroMask, OUTFITS } from './Outfits';

export type Who = 'intern' | 'boss' | 'nisha' | 'leo' | 'mei' | 'cat';
export const NAMES: Record<Who, string> = { intern: 'The intern', boss: 'Gerald (presenting)', nisha: 'Nisha', leo: 'Leo', mei: 'Mei', cat: 'Biscuit' };

interface Look { readonly skin: string; readonly shade: string; readonly hair: string; readonly top: string; readonly topDark: string; readonly wall: string; readonly decor: string }
export const LOOKS: Record<Who, Look> = {
  intern: { skin: '#c98a5e', shade: '#a66a42', hair: '#2a2233', top: '#f4b52e', topDark: '#d3921a', wall: '#2f6f73', decor: '#245a5e' },
  boss: { skin: '#f0bfa0', shade: '#d3977a', hair: '#a9a6a2', top: '#4c5a70', topDark: '#3b475a', wall: '#8b8577', decor: '#776f62' },
  nisha: { skin: '#a9683f', shade: '#86502f', hair: '#1f1a20', top: '#e2604f', topDark: '#bf4a3c', wall: '#e0b98a', decor: '#cba070' },
  leo: { skin: '#6d4630', shade: '#523322', hair: '#17130f', top: '#6fae76', topDark: '#558f5d', wall: '#4b4666', decor: '#3c3854' },
  mei: { skin: '#f3cda8', shade: '#d8a981', hair: '#3a2a26', top: '#8a6fc0', topDark: '#6f56a3', wall: '#d98f86', decor: '#c67a71' },
  cat: { skin: '#e8924a', shade: '#c46f2c', hair: '#c46f2c', top: '#e8924a', topDark: '#c46f2c', wall: '#7fa3b8', decor: '#6a8da2' },
};

export interface Face {
  /** 0 wide open, 1 shut. */
  readonly lids?: number;
  readonly brow?: number;
  readonly mouth?: 'flat' | 'smile' | 'grin' | 'open';
  /** How far an open mouth is open. */
  readonly gape?: number;
  readonly look?: readonly [number, number];
  /** Bigger eyes, for shock. */
  readonly wide?: number;
  /** Sunglasses: 0 above the picture, 1 on the nose. */
  readonly shades?: number;
}

const Eye: FC<{ readonly x: number; readonly lids: number; readonly look: readonly [number, number]; readonly wide: number; readonly lid: string }> = ({ x, lids, look, wide, lid }) => {
  const [rx, ry] = [18 + wide * 7, 21 + wide * 9];
  const edge = -ry + lids * ry * 2;
  const half = rx * Math.sqrt(Math.max(0, 1 - (edge / ry) ** 2));
  return (
    <g transform={`translate(${x} 2)`}>
      <ellipse rx={rx} ry={ry} fill="#fffdf8" />
      <circle cx={look[0] * 8} cy={look[1] * 9} r={10 - wide * 3} fill="#1b1518" />
      <circle cx={look[0] * 8 + 3} cy={look[1] * 9 - 4} r={3} fill="#fff" />
      {lids > 0.02 && <path d={`M${-half} ${edge} A${rx} ${ry} 0 ${edge > 0 ? 1 : 0} 1 ${half} ${edge} Z`} fill={lid} stroke={lid} strokeWidth={2} />}
      {lids > 0.02 && <path d={`M${-half - 2} ${edge} L${half + 2} ${edge}`} stroke="#1b1518" strokeWidth={5} strokeLinecap="round" />}
    </g>
  );
};

const Mouth: FC<{ readonly kind: NonNullable<Face['mouth']>; readonly gape: number }> = ({ kind, gape }) => {
  if (kind === 'open') return <g><ellipse cx={0} cy={52 + gape * 6} rx={13 + gape * 7} ry={3 + gape * 21} fill="#4a1420" />{gape > 0.4 && <ellipse cx={0} cy={60 + gape * 14} rx={10} ry={6} fill="#d8606a" />}</g>;
  if (kind === 'grin') return <path d="M-34 40 Q0 50 34 40 Q28 76 0 76 Q-28 76 -34 40Z" fill="#fffdf8" stroke="#4a1420" strokeWidth={5} strokeLinejoin="round" />;
  return <path d={kind === 'smile' ? 'M-26 46 Q4 68 32 40' : 'M-20 54 Q0 50 20 54'} stroke="#4a1420" strokeWidth={6} strokeLinecap="round" fill="none" />;
};

const HAIR: Record<Exclude<Who, 'cat'>, { readonly back?: ReactNode; readonly front: ReactNode }> = {
  intern: {
    back: <path d="M-88 10 C-112 -70 -70 -128 -8 -122 C70 -132 112 -70 88 14Z" />,
    front: <path d="M-84 -14 C-96 -66 -66 -104 -30 -106 C-44 -130 -12 -146 4 -124 C16 -152 52 -136 40 -110 C84 -108 98 -58 82 -10 C74 -30 66 -40 54 -46 C48 -34 34 -34 28 -48 C18 -30 -2 -30 -8 -48 C-20 -32 -38 -32 -44 -46 C-62 -42 -76 -32 -84 -14Z" />,
  },
  boss: { front: <><path d="M-80 6 C-96 -36 -84 -62 -66 -66 C-70 -40 -72 -20 -72 4Z" /><path d="M80 6 C96 -36 84 -62 66 -66 C70 -40 72 -20 72 4Z" /><path d="M-40 -78 C-10 -98 30 -96 52 -78 C24 -86 -8 -86 -40 -78Z" /><path d="M-38 40 C-26 22 -8 24 0 32 C8 24 26 22 38 40 C22 46 8 44 0 40 C-8 44 -22 46 -38 40Z" /></> },
  nisha: { back: <><circle cx={0} cy={-118} r={40} /><path d="M-90 30 C-106 -96 106 -96 90 30 C84 60 -84 60 -90 30Z" /></>, front: <path d="M-80 -8 C-84 -84 -26 -96 0 -92 C40 -98 84 -80 80 -8 C66 -44 32 -62 0 -78 C-20 -58 -62 -44 -80 -8Z" /> },
  leo: { front: <><path d="M-82 -22 C-84 -100 84 -100 82 -22 L-82 -22Z" fill="#e2604f" /><path d="M-90 -30 L96 -30 C116 -30 128 -16 126 -10 L-86 -14Z" fill="#bf4a3c" /><path d="M-76 14 C-74 76 -40 104 0 104 C40 104 74 76 76 14 C62 36 44 30 0 30 C-44 30 -62 36 -76 14Z" /></> },
  mei: { back: <path d="M-94 96 C-116 -110 116 -110 94 96 C70 116 -70 116 -94 96Z" />, front: <path d="M-80 0 C-86 -90 -40 -96 0 -96 C40 -96 86 -90 80 0 L72 -26 L-72 -26Z" /> },
};

interface PersonProps { readonly who: Exclude<Who, 'cat'>; readonly face?: Face; readonly arms?: readonly ArmProps[]; readonly tilt?: number; readonly outfit?: Outfit }
export const Person: FC<PersonProps> = ({ who, face = {}, arms = [], tilt = 0, outfit }) => {
  const costume = outfit && OUTFITS[outfit];
  const look = { ...LOOKS[who], ...(costume && { top: costume.top, topDark: costume.topDark }) };
  const hasHood = who === 'intern' && !outfit;
  const { lids = 0.12, brow = 0, mouth = 'flat', gape = 0, look: gaze = [0, 0], wide = 0, shades = 0 } = face;
  return (
    <g>
      {costume?.behind}
      <g transform={`rotate(${tilt} 0 120)`} fill={look.hair}>{HAIR[who].back}</g>
      {hasHood && <path d="M-104 128 C-96 74 96 74 104 128 C80 176 -80 176 -104 128Z" fill={look.topDark} />}
      <rect x={-32} y={66} width={64} height={86} rx={24} fill={look.shade} />
      <path d="M-58 122 C-150 132 -192 190 -204 460 L204 460 C192 190 150 132 58 122 C44 158 -44 158 -58 122Z" fill={look.top} />
      {costume?.body}
      {hasHood && <g><path d="M-34 146 L-30 214 M34 146 L30 206" stroke="#fff4d8" strokeWidth={8} strokeLinecap="round" /><path d="M-52 134 L0 262 L52 134" fill="none" stroke="#2f6f73" strokeWidth={9} /><rect x={-40} y={252} width={80} height={48} rx={8} fill="#fffdf8" /><text x={0} y={284} textAnchor="middle" fontSize={21} fontWeight={800} fill="#2a2233" fontFamily="Avenir Next, Helvetica, sans-serif">INTERN</text></g>}
      {who === 'boss' && <g><path d="M-58 122 L0 178 L58 122 L40 116 L0 150 L-40 116Z" fill="#fffdf8" /><path d="M-14 160 L14 160 L24 300 L0 330 L-24 300Z" fill="#b5443a" /></g>}
      <g transform={`rotate(${tilt} 0 120)`}>
        <circle cx={-78} cy={8} r={17} fill={look.shade} /><circle cx={78} cy={8} r={17} fill={look.shade} />
        <path d="M-78 -18 C-78 -98 78 -98 78 -18 C78 54 44 98 0 98 C-44 98 -78 54 -78 -18Z" fill={look.skin} />
        {who === 'leo' && <g fill={look.hair}>{HAIR.leo.front}</g>}
        {outfit === 'hero' && HeroMask}
        <Eye x={-33} lids={lids} look={gaze} wide={wide} lid={look.shade} /><Eye x={33} lids={lids} look={gaze} wide={wide} lid={look.shade} />
        {[-1, 1].map((side) => <path key={side} d={`M${side * 16} ${-34 - brow * 14 - wide * 8} L${side * 52} ${-36 - brow * 14 - wide * 8 + (brow < 0 ? 6 : 0)}`} stroke={who === 'boss' ? '#8f8b86' : '#1b1518'} strokeWidth={9} strokeLinecap="round" />)}
        <path d="M-4 18 Q8 32 -6 34" fill="none" stroke={look.shade} strokeWidth={6} strokeLinecap="round" />
        <Mouth kind={mouth} gape={gape} />
        {who !== 'leo' && <g fill={look.hair}>{HAIR[who].front}</g>}
        {who === 'nisha' && <g fill="none" stroke="#fffdf8" strokeWidth={6}><circle cx={-34} cy={3} r={29} /><circle cx={34} cy={3} r={29} /><path d="M-6 0 L6 0" /></g>}
        {who === 'leo' && <g><path d="M-86 6 C-100 -128 100 -128 86 6" fill="none" stroke="#fffdf8" strokeWidth={13} /><rect x={-106} y={-20} width={32} height={58} rx={15} fill="#fffdf8" /><rect x={74} y={-20} width={32} height={58} rx={15} fill="#fffdf8" /></g>}
        {costume?.head}
        {shades > 0 && <g transform={`translate(0 ${(shades - 1) * 260})`} fill="#131014"><path d="M-68 -20 L-6 -20 C-6 24 -22 30 -38 30 C-58 30 -68 14 -68 -20Z" /><path d="M68 -20 L6 -20 C6 24 22 30 38 30 C58 30 68 14 68 -20Z" /><path d="M-82 -22 L82 -22 L82 -12 L-82 -12Z" /><path d="M-54 -10 L-40 -10 L-52 16Z M20 -10 L34 -10 L22 16Z" fill="#fff" opacity={0.75} /></g>}
      </g>
      {arms.map((arm) => <Arm key={arm.side} {...arm} skin={look.skin} shade={look.shade} sleeve={look.top} cuff={look.topDark} />)}
    </g>
  );
};

/** Biscuit joined by walking on the keyboard. */
export const Cat: FC<{ readonly face?: Face; readonly paw?: number }> = ({ face = {}, paw = 0 }) => {
  const { lids = 0.45, look = [0, 0], wide = 0, mouth = 'flat', gape = 0, shades = 0 } = face;
  const { skin, shade } = LOOKS.cat;
  return (
    <g>
      <path d="M-120 460 C-150 220 -90 110 0 110 C90 110 150 220 120 460Z" fill={skin} />
      <path d="M-50 460 C-64 250 -30 170 0 170 C30 170 64 250 50 460Z" fill="#fbe6cc" />
      <path d="M-96 -20 L-104 -128 L-36 -78Z M96 -20 L104 -128 L36 -78Z" fill={skin} /><path d="M-88 -50 L-92 -104 L-54 -76Z M88 -50 L92 -104 L54 -76Z" fill="#f3b5a5" />
      <ellipse cx={0} cy={14} rx={112} ry={98} fill={skin} />
      <path d="M-14 -82 L0 -40 L14 -82Z M-44 -74 L-28 -44 L-20 -80Z M44 -74 L28 -44 L20 -80Z" fill={shade} />
      <ellipse cx={0} cy={56} rx={46} ry={34} fill="#fbe6cc" />
      <Eye x={-46} lids={lids} look={look} wide={wide} lid={shade} /><Eye x={46} lids={lids} look={look} wide={wide} lid={shade} />
      <path d="M-11 34 L11 34 L0 46Z" fill="#8a3b34" />
      {mouth === 'open' ? <ellipse cx={0} cy={66} rx={12} ry={4 + gape * 14} fill="#4a1420" /> : <path d="M-20 56 Q-8 68 0 52 Q8 68 20 56" fill="none" stroke="#8a3b34" strokeWidth={5} strokeLinecap="round" />}
      <path d="M-60 48 L-136 36 M-60 58 L-134 66 M60 48 L136 36 M60 58 L134 66" stroke="#fffdf8" strokeWidth={4} strokeLinecap="round" />
      {shades > 0 && <g transform={`translate(0 ${(shades - 1) * 260})`} fill="#131014"><path d="M-86 -16 L-10 -16 C-10 26 -30 32 -48 32 C-72 32 -86 16 -86 -16Z M86 -16 L10 -16 C10 26 30 32 48 32 C72 32 86 16 86 -16Z M-104 -20 L104 -20 L104 -10 L-104 -10Z" /></g>}
      {paw > 0 && <g transform={`translate(${148} ${330 - paw * 250})`}><path d="M0 0 L-20 260" stroke={skin} strokeWidth={62} strokeLinecap="round" /><circle r={42} fill={skin} /><circle cy={8} r={17} fill="#f3b5a5" /><circle cx={-23} cy={-15} r={9} fill="#f3b5a5" /><circle cy={-25} r={9} fill="#f3b5a5" /><circle cx={23} cy={-15} r={9} fill="#f3b5a5" /></g>}
    </g>
  );
};
