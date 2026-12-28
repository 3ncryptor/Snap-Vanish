import type { FC } from 'react';
import { AbsoluteFill } from 'remotion';
import { Room, Sitter } from './Room';
import type { SitterProps } from './Room';

const SHOTS: readonly SitterProps[] = [
  { who: 'intern', face: { lids: 0.62, mouth: 'flat' } },
  { who: 'intern', face: { lids: 0.2, mouth: 'smile', brow: 0.5 }, arms: [{ side: 1, wrist: [168, 60], from: 'pinch', size: 1.15 }] },
  { who: 'intern', face: { lids: 0, mouth: 'grin', shades: 1 }, arms: [{ side: 1, wrist: [168, 60], from: 'snapped', size: 1.15 }] },
  { who: 'boss', face: { lids: 0.2, mouth: 'open', gape: 0.5 }, arms: [{ side: -1, wrist: [-168, 80] }] },
  { who: 'nisha', face: { wide: 1, mouth: 'open', gape: 1, lids: 0 } },
  { who: 'leo', face: { lids: 0.7 }, arms: [{ side: 1, wrist: [168, 60], from: 'fist' }] },
  { who: 'mei', face: { lids: 0.5, look: [0.6, -0.5] } },
  { who: 'cat', face: { lids: 0.5 }, paw: 1 },
  { who: 'cat', face: { lids: 0, wide: 1, mouth: 'open', gape: 1 } },
];
export const CastSheet: FC = () => (
  <AbsoluteFill style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', background: '#202124', gap: 10 }}>
    {SHOTS.map((shot, i) => <div key={i} style={{ position: 'relative' }}><Room who={shot.who}><Sitter {...shot} /></Room></div>)}
  </AbsoluteFill>
);
