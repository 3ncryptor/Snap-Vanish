import type { CSSProperties, FC, ReactNode } from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';
import { BurnAway } from '../fx/BurnAway';
import { IN, OUT, ramp } from '../style';

const Footage: FC<{ readonly clip: string; readonly from: number; readonly speed: number; readonly style?: CSSProperties }> = ({ clip, from, speed, style }) => (
  <AbsoluteFill style={style}>
    <OffthreadVideo muted src={staticFile(`${clip}.mp4`)} trimBefore={from} playbackRate={speed} style={{ width: '100%', height: '100%' }} />
  </AbsoluteFill>
);

const BIG: CSSProperties = { fontSize: 178, lineHeight: 0.98, fontWeight: 750, letterSpacing: '-0.05em', whiteSpace: 'nowrap' };
const Corner: FC<{ readonly children: ReactNode; readonly style?: CSSProperties }> = ({ children, style }) => <div style={{ position: 'absolute', left: 96, bottom: 84, transformOrigin: 'left bottom', ...style }}>{children}</div>;
const Shade: FC = () => <AbsoluteFill style={{ background: 'linear-gradient(to top, rgba(8,8,9,0.8) 0%, rgba(8,8,9,0.3) 26%, rgba(8,8,9,0) 48%)' }} />;

/** Lines that slam up from below, one after another. */
const Slam: FC<{ readonly lines: readonly ReactNode[]; readonly at: number; readonly style?: CSSProperties; readonly glow?: string }> = ({ lines, at, style, glow = 'drop-shadow(0 6px 26px rgba(0,0,0,0.5))' }) => {
  const frame = useCurrentFrame();
  // The glow sits outside the boxes that hide the rising lines, so their edges never show in it.
  return (
    <div style={{ filter: glow }}>
      {lines.map((line, i) => {
        const shown = ramp(frame, at + i * 4, at + i * 4 + 14, 0, 1, OUT);
        return <div key={i} style={{ overflow: 'hidden', padding: '0 40px 34px 0', marginBottom: -34 }}><div style={{ ...BIG, ...style, transform: `translateY(${(1 - shown) * 115}%) skewY(${(1 - shown) * 6}deg)`, transformOrigin: 'left' }}>{line}</div></div>;
      })}
    </div>
  );
};

/** What the rest of the call has to say about it. */
const Chat: FC<{ readonly messages: readonly (readonly [number, string, string])[] }> = ({ messages }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', right: 84, top: 76, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 16 }}>
      {messages.map(([at, name, text]) => {
        const shown = ramp(frame, at, at + 9);
        return frame >= at && (
          <div key={text} style={{ opacity: shown, transform: `translateX(${(1 - shown) * 90}px)`, padding: '17px 28px 19px', borderRadius: 26, background: 'rgba(24,24,27,0.9)', boxShadow: '0 14px 50px rgba(0,0,0,0.35)', fontSize: 42, fontWeight: 500 }}>
            <span style={{ color: 'rgba(245,244,242,0.55)', marginRight: 16 }}>{name}</span>{text}
          </div>
        );
      })}
    </div>
  );
};

export const ToDust: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Footage clip="dust" from={0} speed={1.05} style={{ transform: `scale(${1 + ramp(frame, 0, 130, 0, 0.09, (t) => t)})`, transformOrigin: '58% 50%' }} />
      <Shade />
      <Corner><Slam at={45} lines={['Turn to', 'dust.']} /></Corner>
      <Chat messages={[[75, 'Tom', 'wait'], [90, 'Priya', 'WHAT']]} />
    </AbsoluteFill>
  );
};

export const ThroughPortal: FC = () => {
  const frame = useCurrentFrame();
  const dive = ramp(frame, 76, 121, 0, 1, (t) => t ** 3);
  return (
    <AbsoluteFill>
      <Footage clip="portal" from={6} speed={0.72} style={{ transform: `scale(${1 + ramp(frame, 0, 80, 0, 0.06, (t) => t) + dive * 7})`, transformOrigin: '57.5% 43%', filter: `blur(${dive * 9}px) brightness(${1 + dive * 0.5})` }} />
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - ramp(frame, 78, 94) }}>
        <Shade />
        <Corner><Slam at={30} lines={['Take a', 'portal.']} style={{ color: '#ffe9c9' }} glow="drop-shadow(0 0 14px rgba(255,130,30,0.9)) drop-shadow(0 0 46px rgba(255,100,20,0.6))" /></Corner>
        <Chat messages={[[60, 'Marcus', 'is that Everest']]} />
      </div>
    </AbsoluteFill>
  );
};

export const Flight: FC = () => {
  const frame = useCurrentFrame();
  const arrive = ramp(frame, 0, 26, 1, 0, OUT);
  // The recorded flight leans as sin(1.5 t). The words lean with it, a little late.
  const lean = Math.sin(((frame * 0.95 + 26) / 30) * 1.5) * 5;
  const white = ramp(frame, 78, 104, 0, 1, IN);
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      <Footage clip="fly" from={46} speed={0.95} style={{ transform: `rotate(${lean * 0.5}deg) scale(${1.09 + arrive * 0.9 + white * 0.5})`, filter: `blur(${arrive * 14 + white * 8}px)`, opacity: 1 - arrive * 0.35 }} />
      <AbsoluteFill style={{ alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 96, transform: `rotate(${lean}deg)`, opacity: 1 - white }}>
        <Slam at={15} lines={['Or just', 'fly.']} style={{ fontSize: 210 }} glow="drop-shadow(0 4px 10px rgba(24,38,88,0.35)) drop-shadow(0 8px 44px rgba(24,38,88,0.6))" />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 56% 46%, rgba(248,250,255,${white}) ${white * 90}%, rgba(248,250,255,${white * white}) 100%)` }} />
    </AbsoluteFill>
  );
};

export const InFlames: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id="heat" x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.026" numOctaves="2" seed={Math.floor(frame / 2)} result="waves" />
          <feDisplacementMap in="SourceGraphic" in2="waves" scale={13 + 60 * ramp(frame, 84, 118, 0, 1, IN)} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <Footage clip="floo" from={12} speed={1.1} style={{ transform: `scale(${1.1 - ramp(frame, 0, 120, 0, 0.1, (t) => t)})`, transformOrigin: '58% 80%' }} />
      <Shade />
      <Corner style={{ filter: 'url(#heat)' }}>
        <Slam at={15} lines={['Go up in', 'flames.']} style={{ color: '#d9ffdf' }} glow="drop-shadow(0 0 12px rgba(60,255,120,0.8)) drop-shadow(0 -10px 40px rgba(40,230,100,0.6))" />
      </Corner>
      <Chat messages={[[60, 'Ines', 'should we call someone'], [90, 'Host', 'Any blockers?']]} />
      <BurnAway frames={26} />
    </AbsoluteFill>
  );
};

/** No camera move and no slam: the joke is how quiet it is. */
export const BackAway: FC = () => {
  const frame = useCurrentFrame();
  const back = ramp(frame, 40, 104, 0, 1, (t) => t * t * (3 - 2 * t));
  return (
    <AbsoluteFill>
      <Footage clip="hedge" from={14} speed={0.88} />
      <Shade />
      <Corner style={{ opacity: ramp(frame, 8, 20) * (1 - ramp(back, 0.55, 1, 0, 1, (t) => t)), transform: `scale(${1 - back * 0.45})`, filter: `blur(${back * 7}px)` }}>
        <div style={{ ...BIG, fontSize: 132 }}>Back away<br />slowly.</div>
      </Corner>
    </AbsoluteFill>
  );
};

/** Where the last speck of her is, as a share of the picture. */
const SPECK = [66.2, 84.6] as const;
export const VerySmall: FC = () => {
  const frame = useCurrentFrame();
  const chase = ramp(frame, 24, 84, 0, 1, (t) => t * t * (3 - 2 * t));
  const iris = ramp(frame, 72, 102, 105, 0, (t) => t ** 1.3);
  const words = Math.pow(0.02, ramp(frame, 26, 76, 0, 1, (t) => t * t));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ clipPath: `circle(${iris}% at ${SPECK[0]}% ${SPECK[1]}%)` }}>
        <Footage clip="shrink" from={13} speed={0.8} style={{ transform: `scale(${1 + chase * 0.9})`, transformOrigin: `${SPECK[0]}% ${SPECK[1]}%` }} />
        <div style={{ position: 'absolute', left: 96, top: 90, transformOrigin: `1175px 824px`, transform: `scale(${words})`, opacity: words < 0.03 ? 0 : 1 }}>
          <Slam at={2} lines={['Get very,', 'very small.']} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
