import type { FC, ReactNode } from 'react';
import type { Face, Who } from './People';
import { Cat, LOOKS, Person } from './People';
import type { ArmProps } from './Hand';
import type { Outfit } from './Outfits';

/** Everything that happens in one camera picture is drawn on a 640 by 360 board, so it stays sharp at any size. */
export const BOARD = [640, 360] as const;

const DECOR: Record<Who, ReactNode> = {
  intern: <><rect x={36} y={52} width={150} height={12} rx={4} /><rect x={50} y={14} width={18} height={38} /><rect x={72} y={22} width={14} height={30} /><rect x={90} y={10} width={22} height={42} /><path d="M476 40 h110 v84 h-110z" /><path d="M560 360 v-90 c-50 -10 -40 -60 -10 -50 c-10 -50 40 -50 34 0 c40 -8 40 44 -4 50 v90z" /></>,
  boss: <><rect x={430} y={30} width={170} height={112} rx={4} /><rect x={40} y={0} width={110} height={360} /><path d="M40 60 h110 M40 130 h110 M40 200 h110" stroke="#8b8577" strokeWidth={7} /></>,
  nisha: <><circle cx={118} cy={92} r={56} /><rect x={468} y={0} width={132} height={210} rx={8} /></>,
  leo: <><path d="M40 40 l70 20 l-20 70 l-70 -20z" /><rect x={470} y={60} width={130} height={86} rx={8} /><rect x={526} y={146} width={18} height={214} /></>,
  mei: <><rect x={0} y={210} width={640} height={150} /><circle cx={530} cy={84} r={46} /><rect x={70} y={30} width={92} height={120} rx={46} /></>,
  cat: <><rect x={40} y={30} width={190} height={130} rx={8} /><rect x={452} y={150} width={150} height={210} rx={10} /></>,
};

const Chair: FC<{ readonly turn?: number }> = ({ turn = 0 }) => (
  <g transform={`translate(320 330) scale(${Math.cos(turn)} 1)`}><rect x={-88} y={-150} width={176} height={210} rx={46} fill="#26222b" /><rect x={-66} y={-128} width={132} height={150} rx={34} fill="#37313e" /></g>
);

export interface SitterProps { readonly who: Who; readonly face?: Face; readonly arms?: readonly ArmProps[]; readonly paw?: number; readonly tilt?: number; readonly bob?: number; readonly outfit?: Outfit }
/** The person alone, on a clear background, so they can also be burst into confetti. */
export const Sitter: FC<SitterProps> = ({ who, face, arms, paw, tilt, bob = 0, outfit }) => (
  <g transform={`translate(320 ${152 + bob}) scale(0.84)`}>{who === 'cat' ? <Cat face={face} paw={paw} /> : <Person who={who} face={face} arms={arms} tilt={tilt} outfit={outfit} />}</g>
);

export const Room: FC<{ readonly who: Who; readonly chair?: number; readonly hasChair?: boolean; readonly children?: ReactNode }> = ({ who, chair = 0, hasChair = who !== 'cat', children }) => (
  <svg viewBox="0 0 640 360" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
    <rect width={640} height={360} fill={LOOKS[who].wall} />
    <g fill={LOOKS[who].decor}>{DECOR[who]}</g>
    {hasChair && <Chair turn={chair} />}
    {children}
  </svg>
);
