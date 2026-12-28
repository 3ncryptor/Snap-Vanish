import type { FC, ReactNode } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { BOTH, IN, OUT, ramp } from '../style';
import type { ArmProps } from './Hand';
import { Caption, Chat, Meeting } from './Meeting';
import type { TileState } from './Meeting';
import type { Face } from './People';
import { Room, Sitter } from './Room';
import { SnapDust } from './SnapDust';
import { Words } from './Titles';
import { SNAPS, T } from './when';

const talks = (frame: number): Pick<Face, 'mouth' | 'gape'> => ({ mouth: 'open', gape: 0.12 + 0.6 * Math.abs(Math.sin(frame * 0.55) * Math.sin(frame * 0.21 + 1)) });
const nods = (frame: number, seed: number): number => Math.max(0, Math.sin(frame * 0.045 + seed)) ** 3;
const droops = (frame: number, seed: number, lids = 0.62): TileState => ({ face: { lids: Math.min(1, lids + nods(frame, seed) * 0.4) }, bob: nods(frame, seed) * 12, tilt: nods(frame, seed) * 5 });
const boredom = (frame: number): Record<'boss' | 'nisha' | 'leo' | 'mei' | 'cat' | 'intern', TileState> => ({
  boss: { face: { lids: 0.18, ...talks(frame), look: [0.3, 0.2] }, isTalking: true, bob: Math.sin(frame * 0.2) * 2 },
  nisha: droops(frame, 0.4), leo: droops(frame, 2.2, 0.72), mei: { ...droops(frame, 4), face: { lids: 0.5, look: [0.7, -0.6] } }, cat: droops(frame, 1.4, 0.55), intern: droops(frame, 3.1, 0.6),
});

export const Slides: FC = () => {
  const frame = useCurrentFrame();
  return <Meeting hasSlides tiles={boredom(frame)} zoom={[1 + ramp(frame, 0, 120, 0, 0.05, (t) => t), 960, 540]}><Caption name="Gerald" text="So that was slide two." at={34} /></Meeting>;
};

export const Closer: FC = () => {
  const frame = useCurrentFrame();
  const push = ramp(frame, 0, 60, 0, 1, (t) => t * t);
  return <Meeting tiles={boredom(frame + 200)} zoom={[1 + push * 0.55, 330, 650]}><Caption name="Gerald" text="Just one more thing..." at={8} /></Meeting>;
};

const SNAP_ARM: ArmProps = { side: 1, wrist: [168, 60], from: 'pinch', to: 'snapped', size: 1.15 };
const arm = (rise: number, blend = 0): ArmProps => ({ ...SNAP_ARM, wrist: [168, 60 + (1 - rise) * 420], turn: (1 - rise) * 25, blend });
const COOL: Face = { lids: 0.28, mouth: 'smile', brow: 0.7 };

/** Half asleep, then very much awake. */
export const Wake: FC = () => {
  const frame = useCurrentFrame();
  const opens = ramp(frame, 26, 31);
  const zoom = 1.75 - ramp(frame, 38, 62, 0, 0.75, BOTH) + frame * 0.0006;
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '50% 42%' }}>
      <Room who="intern"><Sitter who="intern" face={{ lids: 0.92 - opens * 0.64, brow: opens * 0.7, mouth: frame > 36 ? 'smile' : 'flat' }} arms={[arm(ramp(frame, 46, 66, 0, 1, OUT))]} bob={ramp(frame, 0, 24, 0, 8) * (1 - opens)} /></Room>
    </AbsoluteFill>
  );
};

const FULL = { x: 0, y: 0, w: 1920, h: 1080 } as const;
export const Gone: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${1 + frame * 0.0012})` }}>
        <Room who="intern" chair={frame > 26 ? (frame - 26) * 0.09 : 0} />
        <SnapDust box={FULL} from={[0.72, 0.36]} at={1} cell={3}><Sitter who="intern" face={COOL} arms={[arm(1, 1)]} /></SnapDust>
      </AbsoluteFill>
      <Words at={26} text="GONE." />
    </AbsoluteFill>
  );
};

const SHOCK: Face = { lids: 0, wide: 1, mouth: 'open', gape: 1, brow: 1 };
export const Shock: FC = () => {
  const frame = useCurrentFrame();
  const jump = (delay: number): TileState => ({ face: frame < delay ? { lids: 0.4 } : SHOCK, bob: frame < delay ? 0 : -16 * Math.exp(-(frame - delay) / 7) * Math.cos((frame - delay) * 0.7) });
  return <Meeting tiles={{ boss: { face: { lids: 0.18, ...talks(frame) }, isTalking: true }, nisha: jump(4), leo: jump(7), mei: jump(9), cat: jump(13), intern: { isAway: true, chair: 1.2 * Math.exp(-frame / 25) * Math.sin(frame * 0.2) } }} zoom={[1.02 + frame * 0.0008, 960, 540]}><Chat messages={[[12, 'Leo', 'bro WHAT'], [22, 'Nisha', 'HOW'], [34, 'Mei', 'do it AGAIN']]} /></Meeting>;
};

export const Tiny: FC = () => {
  const frame = useCurrentFrame();
  const steps = [14, 24, 34].reduce((size, at) => size * (1 - 0.56 * ramp(frame, at, at + 5, 0, 1, (t) => 1 - Math.cos(t * 5) * (1 - t))), 1);
  const iris = ramp(frame, 42, 58, 105, 0, (t) => t ** 1.3);
  return (
    <AbsoluteFill style={{ background: '#131014' }}>
      <AbsoluteFill style={{ clipPath: `circle(${iris}% at 50% 84%)` }}>
        <AbsoluteFill style={{ transform: `scale(${1 + ramp(frame, 14, 46, 0, 0.9, BOTH)})`, transformOrigin: '50% 88%' }}>
          <Room who="intern"><g transform={`translate(320 330) scale(${steps}) translate(-320 -330)`}><Sitter who="intern" face={frame < 36 ? { ...COOL, brow: 1 } : { lids: 0, wide: 0.6, mouth: 'grin' }} arms={[{ side: 1, wrist: [168, 60], turn: Math.sin(frame * 0.8) * 14 }]} /></g></Room>
        </AbsoluteFill>
      </AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 84%', transform: `scale(${1 - ramp(frame, 24, 50, 0, 0.94, BOTH)})`, opacity: frame < 50 ? 1 : 0 }}><Words at={14} text="BE TINY." isHigh /></div>
    </AbsoluteFill>
  );
};

const CLOUDS = Array.from({ length: 16 }, (_, i) => ({ x: random(`cx${i}`), y: random(`cy${i}`), near: 0.35 + (i / 16) * 1.3 }));
/** Off on the office chair. */
export const TakeOff: FC = () => {
  const frame = useCurrentFrame();
  const leave = ramp(frame, 66, 90, 0, 1, IN);
  const lean = Math.sin(frame * 0.1) * 9;
  const cloud = (from: number, to: number): ReactNode => CLOUDS.filter(({ near }) => near >= from && near < to).map(({ x, y, near }, i) => (
    <g key={i} transform={`translate(${((((x * 900 - frame * near * 13) % 900) + 900) % 900) - 130} ${near < 0.9 ? 30 + y * 230 : 300 + y * 70}) scale(${near * 0.8})`} fill="#fffdf8" opacity={0.95}><circle r={34} /><circle cx={40} cy={-14} r={42} /><circle cx={84} cy={2} r={32} /><rect x={-30} y={2} width={142} height={32} rx={16} /></g>
  ));
  return (
    <AbsoluteFill style={{ background: '#131014' }}>
      <AbsoluteFill style={{ clipPath: `circle(${ramp(frame, 0, 13, 0, 115)}% at 50% 60%)`, background: 'linear-gradient(#3a7bbf 0%, #86b9dc 52%, #fbd9a5 100%)' }}>
        <svg viewBox="0 0 640 360" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <circle cx={505} cy={250} r={46} fill="#fff3cf" />
          {cloud(0, 0.9)}
          <g transform={`translate(${leave * 520} ${-leave * 330 + Math.sin(frame * 0.13) * 10}) rotate(${lean - leave * 16} 320 220) translate(320 205) scale(${0.66 + leave * 0.5}) translate(-320 -205)`}>
            {Array.from({ length: 12 }, (_, i) => { const age = (frame * 1.4 + i * 3) % 36; return <circle key={i} cx={320 - age * 11} cy={356 + age * 2 + Math.sin(i * 9) * 8} r={10 + age * 0.9} fill="#fffdf8" opacity={1 - age / 36} />; })}
            <rect x={232} y={170} width={176} height={190} rx={46} fill="#26222b" /><path d="M250 352 h140 v22 h-140z M312 374 h16 v30 h-16z M270 404 h100 v10 h-100z" fill="#26222b" />
            <svg x={0} y={0} width={640} height={352} viewBox="0 0 640 352"><Sitter who="intern" face={{ lids: 0, mouth: 'grin', shades: 1 }} arms={[{ side: -1, wrist: [-262, 96], turn: -58 }, { side: 1, wrist: [262, 96], turn: 58 }]} /></svg>
          </g>
          {cloud(0.9, 9)}
        </svg>
      </AbsoluteFill>
      <Words at={12} text="OR TAKE OFF." until={74} />
    </AbsoluteFill>
  );
};

const WATCH = (frame: number, seed: number): TileState => ({ face: { lids: 0, brow: 0.8, mouth: 'smile', look: [seed, 0.1] }, bob: Math.sin(frame * 0.42 + seed) * 4 });
/** Back in the chair, famous. */
export const Legend: FC = () => {
  const frame = useCurrentFrame();
  const drop = ramp(frame, 4, 13, 0, 1, (t) => 1 - (1 - t) ** 3);
  return (
    <Meeting zoom={[1.32 - ramp(frame, 26, 60, 0, 0.32, BOTH), 330, 650]} tiles={{ boss: { face: { lids: 0.18, ...talks(frame) } }, nisha: WATCH(frame, -0.8), leo: WATCH(frame, -1), mei: WATCH(frame, -0.9), cat: WATCH(frame, -1), intern: { face: { lids: 0.1, mouth: 'grin', shades: Math.max(0.01, drop) }, isTalking: frame > 18, arms: [arm(ramp(frame, 34, 48))], bob: Math.sin(frame * 0.42) * 3 } }}>
      <Caption name="The intern" text="It's all in the fingers." at={18} />
    </Meeting>
  );
};

export const Lesson: FC = () => {
  const frame = useCurrentFrame();
  const student = (who: keyof typeof SNAPS): TileState => {
    const left = SNAPS[who] - frame;
    const rise = ramp(-left, -22, -9);
    const face: Face = { lids: 0.05, brow: 0.9, mouth: left < 8 ? 'grin' : 'smile', shades: who === 'intern' ? 1 : 0 };
    if (who === 'cat') return { goneAt: SNAPS.cat, paw: Math.max(0.001, rise), face: { lids: frame > 83 ? 0.4 : 0.1, wide: frame > 75 && frame < 83 ? 0.8 : 0, look: [frame < 77 ? -0.9 : 0, 0] } };
    return { goneAt: SNAPS[who], face, arms: [arm(rise, left <= 1 ? 1 : 0)] };
  };
  const notices = frame > SNAPS.cat + 8;
  const boss: TileState = notices ? { face: { lids: 0, wide: 0.45, brow: 0.8, mouth: 'flat', look: [Math.sin((frame - 128) * 0.35), 0.2] } } : { face: { lids: 0.55, ...talks(frame) }, isTalking: true };
  return <Meeting zoom={[1 + frame * 0.0003, 960, 540]} tiles={{ boss, nisha: student('nisha'), leo: student('leo'), mei: student('mei'), intern: student('intern'), cat: student('cat') }} />;
};

export const Stinger: FC = () => {
  const frame = useCurrentFrame();
  const speaks = frame > 34 && frame < 58;
  return (
    <AbsoluteFill>
      <Meeting zoom={[1 + frame * 0.0006, 330, 280]} tiles={{ boss: { face: { lids: frame > 62 && frame < 66 ? 1 : 0.1, brow: 0.6, ...(speaks ? talks(frame) : { mouth: 'flat' }), look: [frame < 26 ? Math.sin(frame * 0.3) : 0, 0] }, isTalking: speaks }, nisha: { isAway: true }, leo: { isAway: true }, mei: { isAway: true }, intern: { isAway: true }, cat: { isAway: true } }}>
        <Caption name="Gerald" text="So... slide three?" at={34} />
      </Meeting>
      <AbsoluteFill style={{ background: '#000', opacity: frame >= T.end - T.stinger - 6 ? 1 : 0 }} />
    </AbsoluteFill>
  );
};
