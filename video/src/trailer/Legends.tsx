import type { FC } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { BOTH, IN, OUT, ramp } from '../style';
import type { ArmProps } from './Hand';
import type { Outfit } from './Outfits';
import type { Face } from './People';
import { Room, Sitter } from './Room';
import { SnapDust } from './SnapDust';
import { Words } from './Titles';

const COOL: Face = { lids: 0.28, mouth: 'smile', brow: 0.7 };
/** Every costume arrives on this frame, one beat into its scene. */
const POP = 15;
const snapArm = (frame: number): ArmProps => ({ side: 1, wrist: [168, 60 + 330 * ramp(frame, 22, 32, 0, 1, IN)], from: 'pinch', to: 'snapped', blend: frame >= POP ? 1 : 0, size: 1.15 });

/** A ring of dust thrown out as the clothes change. */
const Burst: FC<{ readonly color: string }> = ({ color }) => {
  const t = useCurrentFrame() - POP;
  if (t < 0 || t > 20) return null;
  return <g fill={color}>{Array.from({ length: 170 }, (_, i) => { const angle = random(`a${i}`) * 6.283, far = (60 + random(`f${i}`) * 230) * (1 - Math.exp(-t * 0.2)); return <circle key={i} cx={320 + Math.cos(angle) * far} cy={190 + Math.sin(angle) * far * 0.8} r={(1 + random(`r${i}`) * 3.2) * (1 - t / 21)} />; })}</g>;
};
interface ChangingProps { readonly outfit: Outfit; readonly color: string; readonly face?: Face; readonly arms?: readonly ArmProps[]; readonly bob?: number }
const Changing: FC<ChangingProps> = ({ outfit, color, face = COOL, arms, bob = 0 }) => {
  const frame = useCurrentFrame();
  const squash = frame < POP ? ramp(frame, POP - 4, POP, 0, 0.09, IN) : -0.1 * Math.exp(-(frame - POP) / 4) * Math.cos((frame - POP) * 0.9);
  return <><g transform={`translate(320 360) scale(${1 + squash * 0.7} ${1 - squash}) translate(-320 -360)`}><Sitter who="intern" outfit={frame >= POP ? outfit : undefined} face={face} arms={arms ?? [snapArm(frame)]} bob={bob} /></g><Burst color={color} /></>;
};

const [ZX, ZTOP, ZLOW] = [486, 24, 352];
/** Unzips the air, steps into the night, and zips it shut again. */
export const Mystic: FC = () => {
  const frame = useCurrentFrame();
  const shut = ramp(frame, 72, 82, 0, 1, BOTH), walk = ramp(frame, 46, 66, 0, 1, BOTH);
  const wide = 92 * ramp(frame, 34, 46, 0, 1, BOTH) * (1 - shut), end = ZTOP + (ZLOW - ZTOP) * ramp(frame, 32, 45, 0, 1, BOTH);
  const half = (y: number): number => wide * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - ZTOP) / (end - ZTOP || 1)))) ** 0.7;
  const ys = Array.from({ length: 25 }, (_, i) => ZTOP + ((end - ZTOP) * i) / 24);
  const outline = `M${ys.map((y) => `${ZX - half(y)} ${y}`).join(' L')} L${[...ys].reverse().map((y) => `${ZX + half(y)} ${y}`).join(' L')}Z`;
  const person = <g transform={`translate(${166 * walk} 0) translate(320 340) scale(${1 - walk * 0.6}) translate(-320 -340)`}><Changing outfit="mystic" color="#ffe9c9" arms={frame > 31 ? [{ side: 1, wrist: [178, 60 + 150 * ramp(frame, 33, 45, 0, 1, BOTH) - 110 * ramp(frame, 48, 56)], from: 'fist', to: 'open', blend: ramp(frame, 46, 50) }] : undefined} /></g>;
  return (
    <AbsoluteFill>
      <Room who="intern">
        {frame >= 32 && frame < 84 && <g>
          <clipPath id="tear"><path d={outline} /></clipPath>
          <g clipPath="url(#tear)"><rect width={640} height={360} fill="#17123f" /><circle cx={ZX + 20} cy={96} r={34} fill="#f08a7c" /><ellipse cx={ZX + 20} cy={98} rx={62} ry={11} fill="none" stroke="#ffe9c9" strokeWidth={5} />{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={ZX - 95 + random(`sx${i}`) * 190} cy={20 + ((random(`sy${i}`) * 340 + frame * 1.4) % 340)} r={0.8 + random(`sr${i}`) * 2} fill="#fffdf8" />)}{walk > 0.62 && person}</g>
          {ys.map((y, i) => <g key={i} fill="#f4b52e"><rect x={ZX - half(y) - 6} y={y - 3} width={8} height={5} rx={2} /><rect x={ZX + half(y) - 2} y={y + 2} width={8} height={5} rx={2} /></g>)}
          <g transform={`translate(${ZX} ${end - (ZLOW - ZTOP) * shut})`} fill="#ffe9c9"><rect x={-11} y={-9} width={22} height={20} rx={6} /><rect x={-5} y={9} width={10} height={26} rx={5} /></g>
        </g>}
        {walk <= 0.62 && person}
      </Room>
      <Words at={POP} text="BE A MYSTIC." />
    </AbsoluteFill>
  );
};

const FIRE = ['#d9447f', '#e2604f', '#f4b52e', '#fff3cf'];
const [MOUTH_X, MOUTH_Y] = [320, 200];
const [HICCUP, INHALE, BLAST, CLEAR] = [28, 35, 46, 57];
/** Leaves room for the horns. */
const SMALLER = 'translate(320 360) scale(0.9) translate(-320 -360)';
const FLAME = 'M0 0 C-26 -10 -30 -44 -8 -70 C-10 -52 4 -50 6 -88 C34 -56 32 -14 0 0Z';
const SILHOUETTE = 'M218 360 C218 300 240 268 284 260 C246 240 226 200 230 144 C231 110 246 82 270 62 C238 50 232 14 239 -13 C250 12 272 18 293 36 L302 34 L320 -4 L338 34 L347 36 C368 18 390 12 401 -13 C408 14 402 50 370 62 C394 82 409 110 410 144 C414 200 394 240 356 260 C400 268 422 300 422 360Z';

/** A ring of flames around the mouth: sharp tips, round valleys. */
const flames = (radius: number, seed: string, frame: number): string => {
  const count = 26;
  const at = (i: number, isTip: boolean): string => {
    const angle = ((i % count) + (isTip ? 0 : 0.5)) * (Math.PI * 2 / count) + 0.12 * Math.sin(frame * 0.5 + (i % count));
    const far = Math.max(0, radius) * (isTip ? 1.12 + random(`${seed}${i % count}${frame >> 1}`) * 0.3 : 0.74);
    return `${MOUTH_X + Math.cos(angle) * far} ${MOUTH_Y + Math.sin(angle) * far}`;
  };
  return `M${at(0, true)} ${Array.from({ length: count }, (_, i) => `Q${at(i, false)} ${at(i + 1, true)}`).join(' ')}Z`;
};

/** One small hiccup. One very big one. */
export const Dragon: FC = () => {
  const frame = useCurrentFrame();
  const hiccup = frame < HICCUP ? 0 : Math.exp(-(frame - HICCUP) / 2.6);
  const breath = ramp(frame, INHALE, BLAST, 0, 1, OUT), isBlowing = frame >= BLAST;
  const face: Face = isBlowing ? { lids: 0, wide: 0.5, mouth: 'open', gape: 1, brow: 1 }
    : frame >= INHALE ? { lids: 0.05 + breath * 0.1, wide: breath * 0.4, brow: 1, mouth: 'flat' }
    : frame >= HICCUP ? { lids: 0, wide: 0.8, mouth: 'open', gape: 0.35, brow: 1, look: [0, 0.6] } : COOL;
  const late = frame - 78, second = late < 0 ? 0 : Math.exp(-late / 4);
  return (
    <AbsoluteFill>
      <Room who="intern" hasChair={frame < CLEAR}>
        {frame < CLEAR && <g transform={`translate(${isBlowing ? (random(`dx${frame}`) - 0.5) * 9 : 0} ${-breath * 7 - hiccup * 9}) ${frame >= POP ? SMALLER : ''}`}>
          <Changing outfit="dragon" color="#c9ee8f" face={face} arms={frame > 31 ? [] : undefined} />
          {breath > 0 && !isBlowing && [-1, 1].map((side) => <g key={side}><circle cx={320 + side * 37} cy={190} r={26 * breath} fill="#c98a5e" /><circle cx={320 + side * 40} cy={190} r={13 * breath} fill="#e2604f" opacity={0.45} /></g>)}
          {hiccup > 0.08 && FIRE.slice(1).map((color, i) => <path key={color} d={FLAME} fill={color} transform={`translate(${MOUTH_X} ${MOUTH_Y + 4}) rotate(${Math.sin(frame * 2) * 8}) scale(${hiccup * (1.05 - i * 0.3)})`} />)}
        </g>}
        {frame >= CLEAR && <>
          <defs>
            <radialGradient id="soot" gradientUnits="userSpaceOnUse" cx={320} cy={190} r={390}><stop offset="0.35" stopColor="#1b1418" stopOpacity={0.94} /><stop offset="1" stopColor="#1b1418" stopOpacity={0.62} /></radialGradient>
            <mask id="spared"><rect width={640} height={360} fill="#fff" /><g transform={SMALLER} fill="#000"><path d={SILHOUETTE} />{[-1, 1].map((side) => <path key={side} transform={`translate(320 152) scale(${side * 0.84} 0.84)`} d="M60 230 L96 190 C150 60 220 40 292 34 C270 74 276 104 290 140 C250 134 236 160 238 196 C206 184 186 208 184 270Z" />)}</g></mask>
          </defs>
          <rect width={640} height={360} fill="url(#soot)" mask="url(#spared)" />
          {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={random(`ex${i}`) * 640 + Math.sin(frame * 0.12 + i) * 6} cy={360 - ((random(`ey${i}`) * 360 + frame * (0.8 + random(`ev${i}`) * 1.6)) % 360)} r={1 + random(`er${i}`) * 2.2} fill={FIRE[1 + (i % 2)]} opacity={0.35 + 0.55 * Math.abs(Math.sin(frame * 0.2 + i))} />)}
        </>}
        {second > 0.06 && FIRE.slice(1).map((color, i) => <path key={color} d={FLAME} fill={color} transform={`translate(652 232) rotate(${-90 + Math.sin(frame * 2) * 6}) scale(${second * (2 - i * 0.55)})`} />)}
        {isBlowing && frame < 80 && FIRE.map((color, layer) => {
          const outer = (640 - layer * 165) * ramp(frame, BLAST + layer * 0.8, BLAST + 9 + layer * 0.8, 0, 1, (t) => t ** 1.4), hole = 660 * ramp(frame, CLEAR + (3 - layer) * 1.4, CLEAR + 13 + (3 - layer) * 1.4, 0, 1, (t) => t ** 1.4);
          return outer > 0 && hole < Math.min(659, outer) && <path key={color} fill={color} fillRule="evenodd" d={`${flames(outer, `o${layer}`, frame)} ${flames(hole, `h${layer}`, frame)}`} />;
        })}
      </Room>
      <Words at={POP} text="BE A DRAGON." />
    </AbsoluteFill>
  );
};

/** The pattern on the wall creeps over until only the eyes are left. */
export const Wallpaper: FC = () => {
  const frame = useCurrentFrame();
  const creep = 380 - 400 * ramp(frame, 22, 56, 0, 1, (t) => t);
  const isBlinking = frame >= 62 && frame < 66, hasEyes = frame < 74;
  const face: Face = { lids: isBlinking ? 1 : 0.35, mouth: 'flat', look: [frame > 40 ? Math.sin(frame * 0.22) : 0, 0] };
  return (
    <AbsoluteFill>
      <Room who="intern" hasChair={false}>
        <rect width={640} height={360} fill="#2f6f73" />
        {Array.from({ length: 12 }, (_, row) => Array.from({ length: 17 }, (_, column) => <g key={`${row}-${column}`} transform={`translate(${column * 42 - 10 + (row % 2) * 21} ${row * 34 - 4})`}><path d="M0 -13 C9 -8 9 6 0 13 C-9 6 -9 -8 0 -13Z" fill="#f4b52e" /><circle r={3.4} fill="#2f6f73" /></g>))}
        <defs>
          <linearGradient id="creep" gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={creep - 30} y2={creep + 30}><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
          <mask id="stays"><rect width={640} height={360} fill="url(#creep)" /></mask>
          <clipPath id="eyes"><circle cx={292} cy={154} r={19} /><circle cx={348} cy={154} r={19} /></clipPath>
        </defs>
        <g mask="url(#stays)"><Sitter who="intern" face={face} /></g>
        {hasEyes && creep < 180 && <g clipPath="url(#eyes)"><Sitter who="intern" face={face} /></g>}
      </Room>
      <Words at={18} text="BE WALLPAPER." until={76} />
    </AbsoluteFill>
  );
};

const NOTE = ['#fffdf8', '#f4b52e', '#f08a7c', '#4fb3bf', '#d9447f'];
/** One in six passes in front of the wizard, the rest behind. */
const Butterflies: FC<{ readonly isInFront: boolean }> = ({ isInFront }) => {
  const frame = useCurrentFrame();
  return (
    <g>
      {Array.from({ length: 70 }, (_, i) => {
        if ((i % 6 === 0) !== isInFront) return null;
        const t = frame - 37 - random(`w${i}`) * 24;
        if (t < 0) return null;
        const far = 1 - Math.exp(-t * 0.055), angle = -2.75 + random(`a${i}`) * 2.6 + Math.sin(t * 0.09 + i) * 0.35;
        const x = 468 + Math.cos(angle) * far * (180 + random(`f${i}`) * 420), y = 180 + Math.sin(angle) * far * (70 + random(`g${i}`) * 190) + Math.sin(t * 0.3 + i) * 9 + 60 * far * random(`h${i}`);
        const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 0.55 + i));
        return <g key={i} transform={`translate(${x} ${y}) rotate(${Math.sin(i + t * 0.1) * 28}) scale(${Math.min(1, t / 7) * (0.55 + random(`z${i}`) * 0.95)})`} fill={NOTE[i % 5]}>{[-1, 1].map((side) => <g key={side} transform={`scale(${side * flap} 1)`}><path d="M1 -2 L20 -20 L29 -6 L5 4Z" /><path d="M1 2 L20 6 L15 20 L2 9Z" opacity={0.8} /></g>)}<path d="M0 -9 V11" stroke="#2a2233" strokeWidth={2.6} strokeLinecap="round" /></g>;
      })}
    </g>
  );
};

/** The meeting notes tear themselves up and learn to fly. */
export const Wizard: FC = () => {
  const frame = useCurrentFrame();
  const lift = ramp(frame, 24, 34);
  return (
    <AbsoluteFill>
      <Room who="intern">
        <Butterflies isInFront={false} />
        <Changing outfit="wizard" color="#f4b52e" face={{ lids: 0.05, brow: 1, mouth: 'smile', look: [0.6, -0.8] }} arms={frame > 23 ? [{ side: 1, wrist: [176, 420 - 320 * lift], from: 'fist', to: 'open', blend: ramp(frame, 34, 39) }] : undefined} />
        <Butterflies isInFront />
      </Room>
      <Words at={POP} text="BE A WIZARD." />
    </AbsoluteFill>
  );
};

const QUESTIONS = [{ at: 30, text: 'Quick question?', y: 118 }, { at: 40, text: 'Any updates?', y: 206 }, { at: 50, text: 'Got a sec?', y: 90 }];
const [DOME_X, DOME_Y, DOME_R] = [320, 210, 168];
/** Bubble up against questions, then a ribbon of light for the slides. */
export const Hero: FC = () => {
  const frame = useCurrentFrame();
  const dome = ramp(frame, 22, 30, 0, 1, (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2) * (1 - ramp(frame, 66, 71, 0, 1, IN));
  const hit = Math.max(...QUESTIONS.map(({ at }) => (frame < at + 6 ? 0 : Math.exp(-(frame - at - 6) / 4))));
  const swing = ramp(frame, 80, 91, 0, 1, BOTH), crack = frame - 91;
  const hand: readonly [number, number] = [320 + 0.84 * (176 - swing * 20), 152 + 0.84 * (30 + swing * 70) - 60];
  const reach = ramp(frame, 74, 80) * (1 - ramp(frame, 104, 113, 0, 1, IN));
  const ribbon = `M${hand.join(' ')} ${Array.from({ length: 26 }, (_, k) => { const s = (k + 1) / 26; const bend = Math.sin(s * 7 - frame * 0.55) * 44 * (1 - swing * 0.8) * s; return `L${hand[0] + (s * 170 * (1 - swing) - s * 420 * swing) * reach} ${hand[1] + (bend - s * 60 * (1 - swing) - s * 26 * swing) * reach}`; }).join(' ')}`;
  return (
    <AbsoluteFill>
      <Room who="intern">
        <g transform={`translate(92 118) rotate(${crack > 0 ? Math.min(crack * 5, 74) : -3}) translate(0 ${crack > 0 ? crack * crack * 0.55 : 0})`}><rect x={-72} y={-46} width={144} height={92} rx={6} fill="#fffdf8" /><text x={-56} y={-18} fontSize={17} fontWeight={700} fill="#2c3340" fontFamily="Helvetica, sans-serif">Slide 3 / 94</text><circle cx={34} cy={14} r={22} fill="#4c5a70" /><path d="M-56 2 h48 M-56 16 h40 M-56 30 h46" stroke="#8fa3bd" strokeWidth={6} /></g>
        {reach > 0.02 && <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={ribbon} stroke="#4fd6c8" strokeWidth={17} opacity={0.35} /><path d={ribbon} stroke="#e8fffb" strokeWidth={6} /></g>}
        <Changing outfit="hero" color="#d9447f" face={{ ...COOL, mouth: frame > 36 ? 'grin' : 'smile', look: [frame > 74 ? -0.9 : 0, 0] }} arms={frame > 70 ? [{ side: 1, wrist: [176 - swing * 20, 30 + swing * 70], from: 'fist', turn: 20 - swing * 50 }] : frame > 20 ? [{ side: 1, wrist: [158, 130], turn: 6 }] : undefined} />
        {dome > 0 && <g transform={`translate(${DOME_X} ${DOME_Y}) scale(${dome})`}><circle r={DOME_R} fill="#d9447f" opacity={0.17 + hit * 0.22} /><clipPath id="dome"><circle r={DOME_R} /></clipPath><g clipPath="url(#dome)" fill="none" stroke="#ffd3e4" strokeWidth={2.4} opacity={0.4 + hit * 0.5}>{Array.from({ length: 11 }, (_, r) => Array.from({ length: 9 }, (_, c) => <path key={`${r}-${c}`} transform={`translate(${(c - 4) * 48 + (r % 2) * 24} ${(r - 5) * 41})`} d="M0 -27 L23 -13 V13 L0 27 L-23 13 V-13Z" />))}</g><circle r={DOME_R} fill="none" stroke="#ffd3e4" strokeWidth={6 + hit * 7} /></g>}
        {QUESTIONS.map(({ at, text, y }) => {
          const t = frame - at;
          if (t < 0 || t > 34) return null;
          const x = t < 6 ? 700 - (700 - 540) * (t / 6) : 540 + (t - 6) * 9;
          return <g key={text} transform={`translate(${x} ${y + (t > 6 ? (t - 6) ** 2 * 0.45 : 0)}) rotate(${t > 6 ? (t - 6) * 7 : 0})`}><rect x={-62} y={-19} width={124} height={38} rx={19} fill="#fffdf8" /><path d="M-60 6 L-70 24 L-40 17Z" fill="#fffdf8" /><text y={6} textAnchor="middle" fontSize={15.5} fontWeight={700} fill="#202124" fontFamily="Helvetica, sans-serif">{text}</text></g>;
        })}
        {crack >= 0 && crack < 9 && <g transform="translate(92 118)" stroke="#e8fffb" strokeWidth={5} strokeLinecap="round">{Array.from({ length: 10 }, (_, i) => <path key={i} transform={`rotate(${i * 36})`} d={`M0 ${-18 - crack * 6} V${-42 - crack * 8}`} opacity={1 - crack / 9} />)}</g>}
      </Room>
      <Words at={POP} text="BE A HERO." />
    </AbsoluteFill>
  );
};

const FULL = { x: 0, y: 0, w: 1920, h: 1080 } as const;
const BACK_ARM: ArmProps = { side: 1, wrist: [168, 60], from: 'snapped', size: 1.15 };
/** The same dust, the other way round. */
export const ComeBack: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Room who="intern" chair={1.4 * Math.exp(-frame / 9)} />
      <SnapDust box={FULL} from={[0.72, 0.36]} at={0} cell={3} backFrom={52}><Sitter who="intern" face={{ ...COOL, mouth: 'grin' }} arms={[BACK_ARM]} /></SnapDust>
      <Words at={15} text="THEN COME BACK." />
    </AbsoluteFill>
  );
};
