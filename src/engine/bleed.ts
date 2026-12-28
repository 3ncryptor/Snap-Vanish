import type { FillImage } from '../shared/protocol';

const NEIGHBOURS = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy] as const)).filter(([dx, dy]) => dx || dy);

/**
 * Spreads room colours inwards, ring by ring, until the unknown area is full. The fill model is
 * influenced by the pixels under a hole, so leaving them black gives dark outlines and smudges.
 */
export function bleedEdges({ width, height, rgba }: FillImage): Uint8Array<ArrayBuffer> {
  const out = rgba.slice();
  const known = new Uint8Array(width * height);
  for (let i = 0; i < known.length; i++) known[i] = rgba[i * 4 + 3] > 127 ? 1 : 0;

  for (;;) {
    const reached: number[] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (known[i]) continue;
        const sum = [0, 0, 0];
        let count = 0;
        for (const [dx, dy] of NEIGHBOURS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const n = ny * width + nx;
          if (!known[n]) continue;
          count += 1;
          for (let c = 0; c < 3; c++) sum[c] += out[n * 4 + c];
        }
        if (count === 0) continue;
        for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(sum[c] / count);
        reached.push(i);
      }
    }
    if (reached.length === 0) break;
    for (const i of reached) known[i] = 1;
  }
  return out;
}
