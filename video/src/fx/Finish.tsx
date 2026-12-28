import type { FC, ReactNode } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { AT } from '../timing';

/** Moments that hit: when, how hard, and the colour of the flash. */
const HITS: readonly (readonly [number, number, string])[] = [
  [AT.snap, 1, '255,255,255'], [AT.portal, 0.45, '255,170,80'], [AT.fly, 0.35, '255,255,255'], [AT.fire, 0.5, '190,255,205'],
  [AT.shrink, 0.75, '255,70,60'], [AT.no, 0.3, '0,0,0'], [AT.alsoNo, 0.3, '0,0,0'], [AT.logo + 60, 0.4, '255,255,255'],
];

/** Camera shake, flashes and darker corners over everything. */
export const Finish: FC<{ readonly children: ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const hits = HITS.map(([at, force, color]) => ({ color, left: frame < at ? 0 : force * Math.exp(-(frame - at) / 5), flash: frame < at ? 0 : force * Math.exp(-(frame - at) / 2.6) }));
  const shake = Math.max(...hits.map(({ left }) => left));
  const [x, y] = ['x', 'y'].map((way) => (random(`${way}${frame}`) - 0.5) * 46 * shake);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translate(${x}px, ${y}px) scale(${1 + shake * 0.045})` }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.42) 100%)' }} />
      {hits.map(({ color, flash }, i) => flash > 0.01 && <AbsoluteFill key={HITS[i][0]} style={{ background: `rgba(${color},${flash * 0.9})` }} />)}
    </AbsoluteFill>
  );
};
