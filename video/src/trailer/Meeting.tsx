import type { FC, ReactNode } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ramp } from '../style';
import type { Who } from './People';
import { LOOKS, NAMES } from './People';
import { Room, Sitter } from './Room';
import type { SitterProps } from './Room';
import type { Box } from './SnapDust';
import { SnapDust } from './SnapDust';

export const SANS = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
export const ORDER: readonly Who[] = ['boss', 'nisha', 'leo', 'intern', 'mei', 'cat'];
const TOP = 112;
/** Six cameras, three across. */
export const gridBox = (i: number): Box => ({ x: 24 + (i % 3) * 630, y: TOP + Math.floor(i / 3) * 366, w: 612, h: 344.25 });
/** The same six, small, beside the slides. */
const sideBox = (i: number): Box => ({ x: 1296 + (i % 2) * 306, y: 236 + Math.floor(i / 2) * 182, w: 294, h: 165.4 });

export interface TileState extends Omit<SitterProps, 'who'> {
  /** The frame this one snaps. From then on they are dust. */
  readonly goneAt?: number;
  /** Already away when the scene starts. */
  readonly isAway?: boolean;
  readonly isTalking?: boolean;
  readonly chair?: number;
}

const Tile: FC<{ readonly who: Who; readonly box: Box; readonly state: TileState; readonly isGone: boolean }> = ({ who, box, state, isGone }) => (
  <div style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: 18, overflow: 'hidden', background: LOOKS[who].wall }}>
    <Room who={who} chair={state.chair}>{!isGone && !state.isAway && <Sitter who={who} {...state} />}</Room>
    <span style={{ position: 'absolute', left: 14, bottom: 11, fontSize: box.w > 400 ? 25 : 17, fontWeight: 600, textShadow: '0 1px 5px rgba(0,0,0,0.6)' }}>{NAMES[who]}</span>
    {state.isTalking && <div style={{ position: 'absolute', inset: 0, borderRadius: 18, boxShadow: 'inset 0 0 0 6px #8ab4f8' }} />}
  </div>
);

const Bar: FC = () => (
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
    <span style={{ position: 'absolute', left: 32, fontSize: 28, fontWeight: 500 }}>4:58 PM&nbsp;&nbsp;|&nbsp;&nbsp;Q3 Synergy Update</span>
    <svg width={470} height={68} viewBox="0 0 470 68">
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={34 + i * 84} cy={34} r={33} fill="#3c4043" />)}
      <g stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none"><rect x={28} y={18} width={12} height={20} rx={6} fill="#fff" /><path d="M22 33 a12 12 0 0 0 24 0 M34 45 v6" /><rect x={103} y={25} width={20} height={18} rx={4} fill="#fff" /><path d="M126 34 l8 -6 v12z" fill="#fff" /><path d="M187 44 v-20 h30 v20z M202 40 v-10 M197 34 l5 -5 l5 5" /></g>
      {[-10, 0, 10].map((y) => <circle key={y} cx={286} cy={34 + y} r={3.6} fill="#fff" />)}
      <rect x={350} y={1} width={112} height={66} rx={33} fill="#ea4335" /><path d="M382 40 c14 -12 34 -12 48 0 l-6 8 l-10 -5 v-7 c-6 -2 -12 -2 -16 0 v7 l-10 5z" fill="#fff" />
    </svg>
  </div>
);

export const Caption: FC<{ readonly name: string; readonly text: string; readonly at: number }> = ({ name, text, at }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const shown = text.slice(0, Math.ceil((frame - at) * 1.6));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 128, display: 'flex', justifyContent: 'center' }}>
      <div style={{ padding: '18px 34px 22px', borderRadius: 18, background: 'rgba(18,19,21,0.92)', fontSize: 58, fontWeight: 600 }}><div style={{ fontSize: 26, color: '#8ab4f8', marginBottom: 2 }}>{name}</div>{shown}<span style={{ opacity: 0 }}>{text.slice(shown.length)}</span></div>
    </div>
  );
};

export const Chat: FC<{ readonly messages: readonly (readonly [number, string, string])[] }> = ({ messages }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: 60, bottom: 250, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14 }}>
      {messages.map(([at, name, text]) => {
        const shown = ramp(frame, at, at + 8);
        return frame >= at && <div key={text} style={{ opacity: shown, transform: `translateY(${(1 - shown) * 60}px) scale(${0.8 + shown * 0.2})`, transformOrigin: 'left bottom', padding: '15px 28px 18px', borderRadius: '28px 28px 28px 6px', background: '#fff', color: '#202124', fontSize: 50, fontWeight: 700, boxShadow: '0 14px 44px rgba(0,0,0,0.4)' }}><span style={{ color: '#80868b', fontWeight: 500, fontSize: 34, marginRight: 16 }}>{name}</span>{text}</div>;
      })}
    </div>
  );
};

const Slide: FC = () => (
  <svg viewBox="0 0 1240 697" style={{ position: 'absolute', left: 32, top: 164, width: 1240, height: 697 }} fontFamily={SANS}>
    <rect width={1240} height={697} rx={18} fill="#fbfaf6" /><rect width={1240} height={16} fill="#4c5a70" />
    <text x={70} y={120} fontSize={62} fontWeight={700} fill="#2c3340">Synergy: a deep dive</text>
    <g fontSize={31} fill="#5b6472">{['Aligning our alignment', 'Leveraging key levers', 'Circling back to circle back', 'Next steps for the next steps'].map((line, i) => <text key={line} x={104} y={222 + i * 74}>{line}</text>)}</g>
    {[0, 1, 2, 3].map((i) => <circle key={i} cx={80} cy={212 + i * 74} r={7} fill="#b5443a" />)}
    <circle cx={945} cy={330} r={170} fill="#8fa3bd" /><path d="M945 330 V160 A170 170 0 0 1 945 500Z" fill="#4c5a70" />
    <text x={860} y={340} textAnchor="middle" fontSize={27} fontWeight={600} fill="#fff">Synergy</text><text x={1030} y={340} textAnchor="middle" fontSize={27} fontWeight={600} fill="#fff">Synergy</text>
    <text x={70} y={640} fontSize={27} fill="#8a919c">Confidential. Nobody would want it.</text><text x={1170} y={112} textAnchor="end" fontSize={34} fontWeight={700} fill="#2c3340">2 / 94</text>
  </svg>
);

interface MeetingProps { readonly tiles: Partial<Record<Who, TileState>>; readonly hasSlides?: boolean; readonly children?: ReactNode; readonly zoom?: readonly [number, number, number] }
export const Meeting: FC<MeetingProps> = ({ tiles, hasSlides = false, children, zoom: [scale, x, y] = [1, 960, 540] }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#202124', color: '#fff', fontFamily: SANS }}>
      <AbsoluteFill style={{ transformOrigin: `${x}px ${y}px`, transform: `scale(${scale})` }}>
        {hasSlides && <Slide />}
        {ORDER.map((who, i) => {
          const state = tiles[who] ?? {};
          return <Tile key={who} who={who} box={hasSlides ? sideBox(i) : gridBox(i)} state={state} isGone={state.goneAt !== undefined && frame >= state.goneAt} />;
        })}
        <Bar />
        {!hasSlides && ORDER.map((who, i) => {
          const state = tiles[who];
          if (state?.goneAt === undefined || frame < state.goneAt || frame > state.goneAt + 80) return null;
          return <SnapDust key={who} box={gridBox(i)} from={[0.72, 0.4]} at={state.goneAt} cell={2}><Sitter who={who} {...state} /></SnapDust>;
        })}
      </AbsoluteFill>
      {children}
    </AbsoluteFill>
  );
};
