import type { FC, ReactElement } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cancelRender, continueRender, delayRender } from 'remotion';
import { Drawing } from '../fx/Drawing';
import { noise, random2 } from '../fx/noise';
import { H, W } from '../style';

interface Grain { readonly x: number; readonly y: number; readonly color: number; readonly a: number; readonly b: number; readonly start: number }
export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

function grind(image: CanvasImageSource, box: Box, cell: number, [ox, oy]: readonly [number, number]): Grain[] {
  const [w, h] = [Math.ceil(box.w), Math.ceil(box.h)];
  const context = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas to read the drawing with');
  context.drawImage(image, 0, 0, w, h);
  const { data } = context.getImageData(0, 0, w, h);
  const grains: Grain[] = [];
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const i = (Math.min(h - 1, y + (cell >> 1)) * w + Math.min(w - 1, x + (cell >> 1))) * 4;
      if (data[i + 3] < 100) continue;
      const a = random2(x, y);
      // It starts at the fingers and eats its way across, with a ragged edge.
      const far = Math.hypot(x / w - ox, (y / h - oy) * 0.56);
      const start = far * 34 + noise((x / w) * 22, (y / h) * 13) * 11 + a * 3;
      grains.push({ x: box.x + x, y: box.y + y, color: (data[i + 2] << 16) | (data[i + 1] << 8) | data[i], a, b: random2(y + 999, x), start });
    }
  }
  return grains;
}

interface SnapDustProps {
  /** Who turns to dust, drawn on the 640 by 360 board. */
  readonly children: ReactElement;
  readonly box: Box;
  /** Where the snap was, as a share of the box. */
  readonly from: readonly [number, number];
  readonly at: number;
  readonly cell: number;
  /** Runs backwards, whole again at this frame. */
  readonly backFrom?: number;
}

/** Turns a drawing to dust in its own colours, starting at the fingers that snapped. */
export const SnapDust: FC<SnapDustProps> = ({ children, box, from, at, cell, backFrom }) => {
  const [grains, setGrains] = useState<readonly Grain[]>();
  const [handle] = useState(() => delayRender('Grinding dust'));
  const [markup] = useState(() => renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={box.w} height={box.h} viewBox="0 0 640 360">{children}</svg>));
  useEffect(() => {
    const image = new Image();
    image.onload = () => { setGrains(grind(image, box, cell, from)); };
    image.onerror = () => cancelRender(new Error('Could not draw the picture for the dust'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    // The drawing never changes while it is on screen, so it is read once.
  }, []);
  useEffect(() => { if (grains) continueRender(handle); }, [grains, handle]);

  const draw = useCallback((context: CanvasRenderingContext2D, frame: number) => {
    if (!grains) return;
    const picture = context.createImageData(W, H);
    const pixels = new Uint32Array(picture.data.buffer);
    const scale = 0.4 + 0.6 * (box.w / W);
    for (const { x, y, color, a, b, start } of grains) {
      const t = Math.max(0, (backFrom === undefined ? frame - at : backFrom - frame) - start);
      const life = 1 - t / (22 + b * 26);
      if (life <= 0) continue;
      const pull = t * t * (0.16 + b * 0.34) * scale;
      const curl = Math.min(1, t / 14) * 74 * scale;
      const px = Math.round(x + pull + (noise(x / 95 + t * 0.05, y / 95) - 0.5) * curl * 2 + (a - 0.5) * t * 1.6 * scale);
      const py = Math.round(y - pull * 0.42 + (noise(y / 95, x / 95 + t * 0.06) - 0.5) * curl * 2 + (b - 0.5) * t * 1.6 * scale);
      const size = t === 0 ? cell : Math.max(1, Math.round(cell * (0.35 + 0.65 * life)));
      const ink = ((Math.min(255, life * 420) << 24) | color) >>> 0;
      for (let j = Math.max(0, py); j < Math.min(H, py + size); j++) for (let i = Math.max(0, px); i < Math.min(W, px + size); i++) pixels[j * W + i] = ink;
    }
    context.putImageData(picture, 0, 0);
  }, [at, backFrom, box, cell, grains]);
  return <Drawing width={W} height={H} draw={draw} />;
};
