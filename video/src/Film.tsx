import type { FC, ReactNode } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Dust } from './fx/Dust';
import { Finish } from './fx/Finish';
import { RingWipe } from './fx/RingWipe';
import { EndlessCall } from './scenes/Call';
import { Encore, Plain, Reveal } from './scenes/Ending';
import { BackAway, Flight, InFlames, ThroughPortal, ToDust, VerySmall } from './scenes/Exits';
import { Talk, TruthShade } from './scenes/Talk';
import { BLACK, FONT, INK, ramp } from './style';
import { AT } from './timing';

const Scene: FC<{ readonly from: number; readonly to: number; readonly children: ReactNode }> = ({ from, to, children }) => (
  <Sequence from={from} durationInFrames={to - from} premountFor={20}>{children}</Sequence>
);
export const Sheet: FC<{ readonly children: ReactNode }> = ({ children }) => <AbsoluteFill style={{ color: INK, fontFamily: FONT }}>{children}</AbsoluteFill>;

const talkScatters = (frame: number): number => ramp(frame, 0, 62, 0, 1, (t) => t);
const Shade: FC = () => <AbsoluteFill style={{ opacity: useCurrentFrame() < AT.portal ? 1 : 0 }}><TruthShade /></AbsoluteFill>;

export const Film: FC = () => (
  <Finish>
    <Sheet>
      <AbsoluteFill style={{ background: BLACK }} />
      <Scene from={AT.call} to={AT.snap}><EndlessCall /></Scene>
      <Scene from={AT.snap} to={AT.portal + 32}><ToDust /></Scene>
      <Shade />
      <Scene from={AT.call} to={AT.snap}><Talk /></Scene>
      <Scene from={AT.snap} to={AT.snap + 62}><Dust src="talk-frame.png" scatter={talkScatters} /></Scene>
      <Scene from={AT.portal} to={AT.fly}><RingWipe frames={30} center={[0.58, 0.5]}><ThroughPortal /></RingWipe></Scene>
      <Scene from={AT.fly} to={AT.fire}><Flight /></Scene>
      <Scene from={AT.fire} to={AT.hedge}><InFlames /></Scene>
      <Scene from={AT.hedge} to={AT.shrink}><BackAway /></Scene>
      <Scene from={AT.shrink} to={AT.black}><VerySmall /></Scene>
      <Scene from={AT.black} to={AT.need}><AbsoluteFill style={{ background: BLACK }} /></Scene>
      <Scene from={AT.need} to={AT.no}><Plain text="Do you need this?" /></Scene>
      <Scene from={AT.no} to={AT.productive}><Plain text="No." isAnswer /></Scene>
      <Scene from={AT.productive} to={AT.alsoNo}><Plain text="Will it make you more productive?" /></Scene>
      <Scene from={AT.alsoNo} to={AT.logo}><Plain text="Also no." isAnswer /></Scene>
      <Scene from={AT.logo} to={AT.encore}><Reveal /></Scene>
      <Scene from={AT.encore} to={AT.end}><Encore /></Scene>
    </Sheet>
    <Audio src={staticFile('soundtrack.wav')} />
  </Finish>
);
