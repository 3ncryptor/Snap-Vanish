import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { H, OUT, ramp, W } from '../style';
import { AT, TALK } from '../timing';

const TRUTH: readonly (readonly [number, number, readonly string[]])[] = [
  [AT.truth + 14, AT.face, ['You left this', 'meeting an', 'hour ago.']],
  [AT.face, AT.snap + 1, ['Your face', "didn't."]],
];

/** Everything that hangs in the air when she snaps. Its background is clear, so the same picture can turn to dust. */
export const Talk: FC = () => {
  const frame = useCurrentFrame();
  const settles = ramp(frame, AT.truth - 6, AT.truth + 34);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - settles * 0.84, filter: `blur(${settles * 11}px)` }}>
        {TALK.map(({ at, text, x, y, size }) => {
          if (frame < at) return null;
          const lands = ramp(frame, at, at + 12);
          const near = 1 + (frame - at) * 0.0021 + settles * 0.14;
          return (
            <div key={text} style={{
              position: 'absolute', left: W / 2 + x * W * near, top: H / 2 + y * H * near, whiteSpace: 'nowrap', fontSize: size, fontWeight: 650, letterSpacing: '-0.025em',
              opacity: lands, transform: `translate(-50%, -50%) scale(${near * (1.5 - 0.5 * lands)})`, filter: `blur(${(1 - lands) * 16}px)`, textShadow: '0 4px 40px rgba(0,0,0,0.75), 0 1px 6px rgba(0,0,0,0.6)',
            }}>{text}</div>
          );
        })}
      </AbsoluteFill>
      {TRUTH.map(([from, to, lines]) => frame >= from && frame < to && (
        <div key={from} style={{ position: 'absolute', left: 120, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {lines.map((line, i) => {
            const shown = ramp(frame, from + i * 5, from + i * 5 + 18, 0, 1, OUT);
            return (
              <div key={line} style={{ overflow: 'hidden', paddingBottom: 14, marginBottom: -14 }}>
                <div style={{ fontSize: 150, lineHeight: 1.03, fontWeight: 700, letterSpacing: '-0.045em', transform: `translateY(${(1 - shown) * 112}%)`, textShadow: '0 6px 60px rgba(0,0,0,0.55)' }}>{line}</div>
              </div>
            );
          })}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/** Darkens the left of the picture, where the line of truth stands. */
export const TruthShade: FC = () => {
  const frame = useCurrentFrame();
  const shown = ramp(frame, AT.truth, AT.truth + 30) * (1 - ramp(frame, AT.snap, AT.snap + 34));
  return <AbsoluteFill style={{ opacity: shown, background: 'linear-gradient(to right, rgba(8,8,9,0.88) 0%, rgba(8,8,9,0.62) 38%, rgba(8,8,9,0.12) 70%)' }} />;
};
