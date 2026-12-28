import type { FC, ReactNode } from 'react';
import { useCallback } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { H, ramp, W } from '../style';
import { Drawing } from './Drawing';

interface RingWipeProps { readonly frames: number; readonly center: readonly [number, number]; readonly children: ReactNode }
const SPARKS = 1500;
const BOTTOM: readonly number[] = [255, 122, 26];

/** Burns the next scene open behind a ring of sparks. */
export const RingWipe: FC<RingWipeProps> = ({ frames, center: [cx, cy], children }) => {
  const frame = useCurrentFrame();
  const radiusAt = useCallback((f: number) => ramp(f, 0, frames, 0, 1300, (t) => t * t * (1.7 - 0.7 * t)), [frames]);
  const draw = useCallback((context: CanvasRenderingContext2D, f: number) => {
    if (f > frames + 14) return;
    const [x, y, r] = [cx * W, cy * H, radiusAt(f)];
    context.globalCompositeOperation = 'lighter';
    for (const [width, alpha] of [[90, 0.1], [44, 0.2], [18, 0.5], [7, 1]] as const) {
      context.strokeStyle = `rgba(255,${width < 10 ? 226 : 140},${width < 10 ? 170 : 40},${alpha})`;
      context.lineWidth = width;
      context.beginPath();
      for (let k = 0; k <= 160; k++) {
        const angle = (k / 160) * Math.PI * 2;
        const wobble = r + Math.sin(angle * 9 + f * 0.9) * 5 + (random(`w${k % 160}-${f}`) - 0.5) * 12;
        context.lineTo(x + Math.cos(angle) * wobble, y + Math.sin(angle) * wobble);
      }
      context.stroke();
    }
    for (let k = 0; k < SPARKS; k++) {
      // Sparks leave the ring where it was when they were born, along its turn.
      const born = random(`b${k}`) * frames, age = f - born;
      if (age < 0 || age > 16) continue;
      const angle = random(`a${k}`) * Math.PI * 2, speed = 9 + random(`s${k}`) * 30, from = radiusAt(born);
      const turn = angle + 1.15;
      const at = (t: number): readonly [number, number] => [x + Math.cos(angle) * from + Math.cos(turn) * speed * t, y + Math.sin(angle) * from + Math.sin(turn) * speed * t + t * t * 0.7];
      const life = 1 - age / 16;
      context.strokeStyle = `rgba(${BOTTOM[0]},${Math.round(BOTTOM[1] + 110 * life)},${Math.round(BOTTOM[2] + 90 * life * life)},${life})`;
      context.lineWidth = 1 + random(`t${k}`) * 3;
      context.beginPath();
      context.moveTo(...at(age));
      context.lineTo(...at(Math.max(0, age - 1.3)));
      context.stroke();
    }
    context.globalCompositeOperation = 'source-over';
  }, [cx, cy, frames, radiusAt]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: frame >= frames ? undefined : `circle(${radiusAt(frame)}px at ${cx * 100}% ${cy * 100}%)` }}>{children}</AbsoluteFill>
      <Drawing width={W} height={H} draw={draw} />
    </AbsoluteFill>
  );
};
