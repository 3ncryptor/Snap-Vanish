import type { FC } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';
import { H, W } from '../style';
import { Drawing } from './Drawing';
import { noise, random2 } from './noise';

interface Grain { readonly x: number; readonly y: number; readonly color: number; readonly alpha: number; readonly a: number; readonly b: number }
const CELL = 3;

/** Every visible piece of a picture with a clear background. */
function grainsOf(image: CanvasImageSource): Grain[] {
  const canvas = new OffscreenCanvas(W, H);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas to read the picture with');
  context.drawImage(image, 0, 0, W, H);
  const { data } = context.getImageData(0, 0, W, H);
  const grains: Grain[] = [];
  for (let y = 1; y < H; y += CELL) {
    for (let x = 1; x < W; x += CELL) {
      const i = (y * W + x) * 4;
      if (data[i + 3] > 14) grains.push({ x, y, color: (data[i + 2] << 16) | (data[i + 1] << 8) | data[i], alpha: data[i + 3] / 255, a: random2(x, y), b: random2(y + 5000, x) });
    }
  }
  return grains;
}

interface DustProps {
  readonly src: string;
  /** How far apart the picture is at this frame: 0 whole, 1 gone. */
  readonly scatter: (frame: number) => number;
  /** Which way the crumbling moves across, and where the wind blows. */
  readonly wind?: readonly [number, number];
}

/** A picture that crumbles to dust, or gathers from it when `scatter` runs backwards. */
export const Dust: FC<DustProps> = ({ src, scatter, wind = [620, -330] }) => {
  const [grains, setGrains] = useState<Grain[]>();
  const [handle] = useState(() => delayRender(`Reading ${src}`));
  useEffect(() => {
    const image = new Image();
    image.onload = () => { setGrains(grainsOf(image)); };
    image.onerror = () => cancelRender(new Error(`Could not read ${src}`));
    image.src = staticFile(src);
  }, [src]);
  useEffect(() => { if (grains) continueRender(handle); }, [grains, handle]);

  const draw = useCallback((context: CanvasRenderingContext2D, frame: number) => {
    const amount = scatter(frame);
    if (!grains || amount >= 1) return;
    const picture = context.createImageData(W, H);
    const pixels = new Uint32Array(picture.data.buffer);
    for (const { x, y, color, alpha, a, b } of grains) {
      // The edge of the crumbling is ragged, and runs from left to right.
      const start = (x / W) * 0.34 + noise(x / 90, y / 90) * 0.2 + a * 0.05;
      const t = Math.min(1, Math.max(0, (amount - start) / (1 - 0.59)));
      const pull = t * t * (0.35 + b * 1.1);
      const swirl = noise(x / 160 + t * 1.6, y / 160 - t) - 0.5;
      const px = Math.round(x + wind[0] * pull + swirl * 520 * t * t + (a - 0.5) * 60 * t);
      const py = Math.round(y + wind[1] * pull + (noise(y / 140, x / 140 + t * 1.8) - 0.5) * 460 * t * t + (b - 0.5) * 60 * t);
      const size = t === 0 ? CELL : Math.max(1, Math.round((CELL + 1) * (1 - t * 0.75) * (0.6 + a * 0.6)));
      const shown = alpha * (1 - Math.max(0, t - 0.35 - b * 0.35) / 0.3);
      if (shown <= 0.02) continue;
      const ink = ((Math.min(255, shown * 255) << 24) | color) >>> 0;
      for (let j = Math.max(0, py); j < Math.min(H, py + size); j++) for (let i = Math.max(0, px); i < Math.min(W, px + size); i++) pixels[j * W + i] = ink;
    }
    context.putImageData(picture, 0, 0);
  }, [grains, scatter, wind]);

  return <Drawing width={W} height={H} draw={draw} />;
};
