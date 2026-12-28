import type { FC } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Dust } from '../fx/Dust';
import { BLACK, ramp } from '../style';
import { AT } from '../timing';
import { Call } from './Call';

/** Plain words on black, held just long enough. */
export const Plain: FC<{ readonly text: string; readonly isAnswer?: boolean }> = ({ text, isAnswer = false }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BLACK, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: isAnswer ? 300 : 116, fontWeight: isAnswer ? 760 : 600, letterSpacing: '-0.045em', transform: `scale(${(isAnswer ? 1.1 : 1.03) - ramp(frame, 0, isAnswer ? 7 : 50, 0, isAnswer ? 0.1 : 0.03)})` }}>{text}</div>
    </AbsoluteFill>
  );
};

/** The logo alone on a clear background, so it can be gathered from dust. */
export const Logo: FC = () => (
  <AbsoluteFill style={{ alignItems: 'center', paddingTop: 232 }}>
    <Img src={staticFile('logo.png')} style={{ width: 210, height: 210 }} />
    <div style={{ fontSize: 196, fontWeight: 740, letterSpacing: '-0.05em', marginTop: 34, lineHeight: 1.05 }}>Snap Vanish</div>
  </AbsoluteFill>
);

const gathers = (frame: number): number => 1 - ramp(frame, 0, 60, 0, 1, (t) => 1 - (1 - t) ** 1.6);
const LOGO_WIND = [-520, 380] as const;

export const Reveal: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <AbsoluteFill style={{ opacity: ramp(frame, 40, 90), background: 'radial-gradient(ellipse at 50% 42%, rgba(255,240,220,0.13) 0%, rgba(255,240,220,0) 55%)' }} />
      <AbsoluteFill style={{ transform: `scale(${1 + ramp(frame, 60, 150, 0, 0.025, (t) => t)})` }}>
        {frame < 60 ? <Dust src="logo-frame.png" scatter={gathers} wind={LOGO_WIND} /> : <Logo />}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 730, textAlign: 'center' }}>
          <div style={{ fontSize: 74, fontWeight: 500, letterSpacing: '-0.025em', opacity: ramp(frame, 66, 84), transform: `translateY(${ramp(frame, 66, 84, 26, 0)}px)` }}>Make it official.</div>
          <div style={{ fontSize: 38, marginTop: 58, color: 'rgba(245,244,242,0.62)', opacity: ramp(frame, 84, 102) }}>Free for Google Meet, Teams and Zoom in Chrome</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Nobody has noticed. */
export const Encore: FC = () => {
  const frame = useCurrentFrame();
  const shown = AT.end - AT.encore;
  return (
    <AbsoluteFill>
      <Call picture="room.jpg" push={0.03 + (frame / shown) * 0.05} minutes={178 + frame / 1800} speaker={8} caption={frame > 24 ? 'Great. Same time tomorrow?' : undefined} />
      <AbsoluteFill style={{ background: '#000', opacity: frame >= shown - 8 ? 1 : 0 }} />
    </AbsoluteFill>
  );
};
