import type { FC } from 'react';
import { useCallback } from 'react';
import { ramp } from '../style';
import { Drawing } from './Drawing';
import { fbm } from './noise';

const [WIDE, HIGH] = [640, 360];

/** White cloud that green fire eats through from below. */
export const BurnAway: FC<{ readonly frames: number }> = ({ frames }) => {
  const draw = useCallback((context: CanvasRenderingContext2D, frame: number) => {
    if (frame > frames) return;
    const picture = context.createImageData(WIDE, HIGH);
    const line = ramp(frame, 0, frames, 0.12, 1.45, (t) => t);
    for (let y = 0; y < HIGH; y++) {
      for (let x = 0; x < WIDE; x++) {
        const left = fbm(x / 74, y / 60 + frame * 0.05) * 0.95 + (1 - y / HIGH) * 0.75 - line;
        if (left <= -0.02) continue;
        const i = (y * WIDE + x) * 4;
        const glow = Math.max(0, 1 - Math.abs(left) / 0.13), core = Math.max(0, 1 - Math.abs(left) / 0.035);
        picture.data[i] = 246 * (1 - glow) + (30 + 200 * core) * glow;
        picture.data[i + 1] = 248 * (1 - glow) + 255 * glow;
        picture.data[i + 2] = 252 * (1 - glow) + (90 + 130 * core) * glow;
        picture.data[i + 3] = left < 0 ? 255 * (1 + left / 0.02) : 255;
      }
    }
    context.putImageData(picture, 0, 0);
  }, [frames]);
  return <Drawing width={WIDE} height={HIGH} draw={draw} />;
};
