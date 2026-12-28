import type { FC, ReactNode } from 'react';
import { AbsoluteFill, Audio, random, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { OUT, ramp } from '../style';
import { ComeBack, Dragon, Hero, Mystic, Wallpaper, Wizard } from './Legends';
import { Closer, Gone, Legend, Lesson, Shock, Slides, Stinger, TakeOff, Tiny, Wake } from './Scenes';
import { Card, LogoScene, Review } from './Titles';
import { SNAPS, T } from './when';

const Scene: FC<{ readonly from: number; readonly to: number; readonly children: ReactNode }> = ({ from, to, children }) => <Sequence from={from} durationInFrames={to - from} premountFor={15}>{children}</Sequence>;

/** When the picture jolts, and how hard. */
const HITS: readonly (readonly [number, number])[] = [
  [T.cardOne, 0.35], [T.cardTwo, 0.35], [T.snap, 1.2], [T.mystic + 15, 0.4], [T.dragon + 15, 0.4], [T.dragon + 28, 0.2], [T.dragon + 47, 1], [T.tiny + 14, 0.3], [T.wizard + 15, 0.4], [T.hero + 15, 0.4], [T.hero + 91, 0.9], [T.fly + 12, 0.3],
  ...Object.values(SNAPS).map((at): readonly [number, number] => [T.lesson + at, 0.4]), [T.reviews, 0.3], [T.reviewTwo, 0.3], [T.reviewThree, 0.3], [T.logo + 60, 0.7],
];
const FLASHES = [T.snap, T.logo + 60];

const Shaken: FC<{ readonly children: ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const force = Math.max(...HITS.map(([at, hard]) => (frame < at ? 0 : hard * Math.exp(-(frame - at) / 4))));
  const flash = Math.max(...FLASHES.map((at) => (frame < at ? 0 : Math.exp(-(frame - at) / 2.2))));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translate(${(random(`x${frame}`) - 0.5) * 44 * force}px, ${(random(`y${frame}`) - 0.5) * 44 * force}px) scale(${1 + force * 0.04})` }}>{children}</AbsoluteFill>
      {flash > 0.02 && <AbsoluteFill style={{ background: '#fffbe9', opacity: flash * 0.8 }} />}
    </AbsoluteFill>
  );
};

/** Cinema bars: they close for the trailer voice and are blown open by the snap. */
const Bars: FC = () => {
  const frame = useCurrentFrame();
  const height = 128 * ramp(frame, T.cardOne - 1, T.cardOne) * (1 - ramp(frame, T.snap, T.snap + 8, 0, 1, OUT));
  return <>{(['top', 'bottom'] as const).map((edge) => <div key={edge} style={{ position: 'absolute', left: 0, right: 0, [edge]: 0, height, background: '#000' }} />)}</>;
};

export const Trailer: FC = () => (
  <AbsoluteFill>
    <Shaken>
      <Scene from={T.slides} to={T.cardOne}><Slides /></Scene>
      <Scene from={T.cardOne} to={T.closer}><Card small="This summer" big="ONE MEETING" size={300} /></Scene>
      <Scene from={T.closer} to={T.cardTwo}><Closer /></Scene>
      <Scene from={T.cardTwo} to={T.wake}><Card big={'COULD HAVE BEEN\nAN EMAIL'} size={215} /></Scene>
      <Scene from={T.wake} to={T.snap}><Wake /></Scene>
      <Scene from={T.snap} to={T.shock}><Gone /></Scene>
      <Scene from={T.shock} to={T.mystic}><Shock /></Scene>
      <Scene from={T.mystic} to={T.dragon}><Mystic /></Scene>
      <Scene from={T.dragon} to={T.wallpaper}><Dragon /></Scene>
      <Scene from={T.wallpaper} to={T.tiny}><Wallpaper /></Scene>
      <Scene from={T.tiny} to={T.wizard}><Tiny /></Scene>
      <Scene from={T.wizard} to={T.hero}><Wizard /></Scene>
      <Scene from={T.hero} to={T.fly}><Hero /></Scene>
      <Scene from={T.back} to={T.legend}><ComeBack /></Scene>
      <Scene from={T.fly} to={T.back}><TakeOff /></Scene>
      <Scene from={T.legend} to={T.lesson}><Legend /></Scene>
      <Scene from={T.lesson} to={T.reviews}><Lesson /></Scene>
      <Scene from={T.reviews} to={T.reviewTwo}><Review quote="Where did everyone go?" by="Gerald, still presenting" /></Scene>
      <Scene from={T.reviewTwo} to={T.reviewThree}><Review quote="Zero productivity." by="HR" /></Scene>
      <Scene from={T.reviewThree} to={T.logo}><Review quote="Meow." by="Biscuit" stars={5} /></Scene>
      <Scene from={T.logo} to={T.stinger}><LogoScene /></Scene>
      <Scene from={T.stinger} to={T.end}><Stinger /></Scene>
    </Shaken>
    <Bars />
    <Audio src={staticFile('soundtrack.wav')} />
  </AbsoluteFill>
);
