import type { FC, ReactNode } from 'react';
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, Series, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { lengthOf, SPELLS, VANISHES, type Scene } from './scenes';

const INK = '#f5f4f2';
const PAPER = '#121212';
const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const OPENING_FRAMES = 60;
const BRIDGE_FRAMES = 38;
const CLOSING_FRAMES = 84;
export const BRAND_FRAMES = OPENING_FRAMES + lengthOf(VANISHES) + BRIDGE_FRAMES + lengthOf(SPELLS) + CLOSING_FRAMES;

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Comes up into place, and fades before the scene ends unless it is the last thing on screen. */
const Rise: FC<{ readonly delay?: number; readonly stays?: boolean; readonly children: ReactNode }> = ({ delay = 0, stays = false, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const shown = interpolate(frame, [delay, delay + 14], [0, 1], { ...clamp, easing: EASE });
  const leaves = stays ? 1 : interpolate(frame, [durationInFrames - 8, durationInFrames - 1], [1, 0], clamp);
  return <div style={{ opacity: shown * leaves, transform: `translateY(${(1 - shown) * 22}px)` }}>{children}</div>;
};

const Statement: FC<{ readonly children: ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: PAPER, alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.12, textAlign: 'center' }}>{children}</div>
  </AbsoluteFill>
);

const Clip: FC<Scene> = ({ clip, title, note, from, speed = 1 }) => (
  <AbsoluteFill>
    <OffthreadVideo muted src={staticFile(clip)} trimBefore={from} playbackRate={speed} />
    <AbsoluteFill style={{ background: 'linear-gradient(to top, rgba(12,12,12,0.86) 0%, rgba(12,12,12,0.5) 14%, rgba(12,12,12,0) 32%)' }} />
    <div style={{ position: 'absolute', left: 56, right: 56, bottom: 34 }}>
      <Rise delay={2}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 64, fontWeight: 650, letterSpacing: '-0.03em' }}>{title}</span>
          <span style={{ fontSize: 38, color: 'rgba(245,244,242,0.88)' }}>{note}</span>
        </div>
      </Rise>
    </div>
  </AbsoluteFill>
);

const Closing: FC = () => (
  <AbsoluteFill style={{ background: PAPER, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
    <Rise stays><Img src={staticFile('logo.png')} style={{ width: 132, height: 132 }} /></Rise>
    <Rise stays delay={5}><div style={{ fontSize: 88, fontWeight: 650, letterSpacing: '-0.035em', marginTop: 22 }}>Snap Vanish</div></Rise>
    <Rise stays delay={11}><div style={{ fontSize: 32, marginTop: 14, color: 'rgba(245,244,242,0.8)' }}>For Google Meet, Microsoft Teams and Zoom in Chrome</div></Rise>
    <Rise stays delay={18}><div style={{ fontSize: 26, marginTop: 40, color: 'rgba(245,244,242,0.55)' }}>The AI runs in your browser. No server, no account.</div></Rise>
  </AbsoluteFill>
);

const scenes = (list: readonly Scene[]): ReactNode => list.map((scene) => (
  <Series.Sequence key={scene.clip} durationInFrames={scene.frames} premountFor={15}><Clip {...scene} /></Series.Sequence>
));

export const Brand: FC = () => (
  <AbsoluteFill style={{ background: PAPER, color: INK, fontFamily: FONT }}>
    <Series>
      <Series.Sequence durationInFrames={OPENING_FRAMES}>
        <Statement>
          <Rise>Some meetings deserve</Rise>
          <Sequence layout="none"><Rise delay={12}>a better exit.</Rise></Sequence>
        </Statement>
      </Series.Sequence>
      {scenes(VANISHES)}
      <Series.Sequence durationInFrames={BRIDGE_FRAMES}><Statement><Rise>Or stay, and show off.</Rise></Statement></Series.Sequence>
      {scenes(SPELLS)}
      <Series.Sequence durationInFrames={CLOSING_FRAMES}><Closing /></Series.Sequence>
    </Series>
  </AbsoluteFill>
);
