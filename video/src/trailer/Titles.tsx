import type { FC, CSSProperties } from 'react';
import { AbsoluteFill, Img, random, staticFile, useCurrentFrame } from 'remotion';
import { Dust } from '../fx/Dust';
import { BLACK, INK, OUT, ramp } from '../style';

export const POSTER = '"Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif';

/** One line that slams into the corner of a scene. */
export const Words: FC<{ readonly text: string; readonly at: number; readonly until?: number; readonly isHigh?: boolean }> = ({ text, at, until, isHigh = false }) => {
  const frame = useCurrentFrame();
  if (frame < at || (until !== undefined && frame >= until)) return null;
  const lands = ramp(frame, at, at + 7, 0, 1, OUT);
  return <div style={{ position: 'absolute', left: 70, ...(isHigh ? { top: 30 } : { bottom: 26 }), fontFamily: POSTER, fontWeight: 900, fontSize: 205, lineHeight: 1, letterSpacing: '-0.02em', color: INK, whiteSpace: 'nowrap', transformOrigin: 'left bottom', transform: `scale(${1.7 - lands * 0.7}) rotate(${(1 - lands) * -5}deg)`, opacity: ramp(frame, at, at + 3), textShadow: '0 5px 0 rgba(19,16,20,0.9), 0 0 50px rgba(19,16,20,0.45)' }}>{text}</div>;
};

/** A trailer card: huge words drifting forward out of the dark, with a light passing over them. */
export const Card: FC<{ readonly small?: string; readonly big: string; readonly size?: number }> = ({ small, big, size = 250 }) => {
  const frame = useCurrentFrame();
  const light = -300 + frame * 46;
  const lines = big.split('\n');
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 55%, #2b2026 0%, #0b0b0c 62%)', alignItems: 'center', justifyContent: 'center', fontFamily: POSTER, color: INK, textAlign: 'center' }}>
      {Array.from({ length: 70 }, (_, i) => <div key={i} style={{ position: 'absolute', left: `${random(`l${i}`) * 100}%`, top: `${((random(`t${i}`) * 100 - frame * (0.1 + random(`s${i}`) * 0.35)) % 100 + 100) % 100}%`, width: 2 + random(`z${i}`) * 4, height: 2 + random(`z${i}`) * 4, borderRadius: 4, background: '#f4b52e', opacity: 0.15 + random(`o${i}`) * 0.5 }} />)}
      <div style={{ transform: `scale(${1 + frame * 0.0016})`, opacity: ramp(frame, 0, 5) }}>
        {small && <div style={{ fontSize: 84, fontWeight: 600, letterSpacing: '0.02em', marginBottom: 4 }}>{small}</div>}
        <svg width={1800} height={size * 0.98 * lines.length} viewBox={`0 0 1800 ${size * 0.98 * lines.length}`} style={{ display: 'block' }}>
          <defs><linearGradient id="shine" gradientUnits="userSpaceOnUse" x1={light - 260} x2={light + 260} y1={0} y2={90}><stop offset="0" stopColor={INK} /><stop offset="0.5" stopColor="#f4b52e" /><stop offset="1" stopColor={INK} /></linearGradient></defs>
          {lines.map((line, i) => <text key={line} x={900} y={size * (0.8 + i * 0.94)} textAnchor="middle" fontSize={size} fontWeight={900} letterSpacing="-0.015em" fill="url(#shine)">{line}</text>)}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

/** What the critics say. */
export const Review: FC<{ readonly quote: string; readonly by: string; readonly stars?: number }> = ({ quote, by, stars = 1 }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BLACK, alignItems: 'center', justifyContent: 'center', color: INK, fontFamily: POSTER, textAlign: 'center' }}>
      <div style={{ transform: `scale(${1.12 - ramp(frame, 0, 7, 0, 0.12) + frame * 0.0009})` }}>
        <svg width={420} height={76} viewBox="0 0 420 76">{[0, 1, 2, 3, 4].map((i) => <path key={i} transform={`translate(${42 + i * 84} 40)`} d="M0 -34 L10 -11 L34 -10 L15 6 L22 30 L0 16 L-22 30 L-15 6 L-34 -10 L-10 -11Z" fill={i < stars ? '#f4b52e' : '#3a3638'} />)}</svg>
        <div style={{ fontSize: 158, fontWeight: 900, lineHeight: 1.05, letterSpacing: '-0.015em' }}>{`\u201c${quote}\u201d`}</div>
        <div style={{ fontSize: 66, fontWeight: 500, color: 'rgba(245,244,242,0.68)', opacity: ramp(frame, 8, 15) }}>{by}</div>
      </div>
    </AbsoluteFill>
  );
};

const gathers = (frame: number): number => 1 - ramp(frame, 0, 60, 0, 1, (t) => 1 - (1 - t) ** 1.6);
const WIND = [-520, 380] as const;
export const TrailerLogo: FC = () => (
  <AbsoluteFill style={{ alignItems: 'center', paddingTop: 176, color: INK, fontFamily: POSTER }}>
    <Img src={staticFile('logo.png')} style={{ width: 200, height: 200 }} />
    <div style={{ fontSize: 290, fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1 }}>SNAP VANISH</div>
  </AbsoluteFill>
);
export const LogoScene: FC = () => {
  const frame = useCurrentFrame();
  const line = (at: number): CSSProperties => ({ display: 'inline-block', opacity: ramp(frame, at, at + 6), transform: `scale(${1.35 - ramp(frame, at, at + 8, 0, 0.35)})` });
  return (
    <AbsoluteFill style={{ background: BLACK, color: INK, fontFamily: POSTER }}>
      <AbsoluteFill style={{ opacity: ramp(frame, 44, 66), background: 'radial-gradient(ellipse at 50% 45%, rgba(244,181,46,0.2) 0%, rgba(244,181,46,0) 58%)' }} />
      <AbsoluteFill style={{ transform: `scale(${1 + ramp(frame, 60, 150, 0, 0.03, (t) => t)})` }}>
        {frame < 60 ? <Dust src="trailer-logo.png" scatter={gathers} wind={WIND} /> : <TrailerLogo />}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center' }}>
          <div style={{ fontSize: 88, fontWeight: 700 }}><span style={line(90)}>Totally useless.</span>&nbsp; <span style={{ ...line(114), color: '#f4b52e' }}>Absolutely worth it.</span></div>
          <div style={{ fontSize: 44, fontWeight: 500, marginTop: 34, color: 'rgba(245,244,242,0.7)', opacity: ramp(frame, 122, 132) }}>Free for Google Meet, Teams and Zoom in Chrome</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
