import type { FillImage } from '../shared/protocol';
import { bleedEdges } from './bleed';

/** Colours are compared in steps of 16 levels, and a match may be one step off in each channel. */
const COLOUR_SHIFT = 4;
const COLOUR_STEPS = 256 >> COLOUR_SHIFT;
/** How far from the hole, as a share of the width, a colour still counts as belonging to that part of the room. */
const BAND_SHARE = 0.12;
/** Colours count as nearby within a quarter of the picture width: 4 of 16 tiles. */
const TILES_ACROSS = 16;
const TILE_REACH = 4;
/** A wall is plain if almost no pixel within reach stands out from its immediate surroundings. */
const DETAIL_RADIUS = 6;
const DETAIL_LEVELS = 14;
const DETAIL_REACH = 48;
const PLAIN_MAX_DETAIL = 0.01;
const SMOOTH_WIDTH = 64;
const SMOOTH_PASSES = 600;
const SPREAD_RADIUS = 7;
const MIN_DENSITY = 0.12;
const FULL_DENSITY = 0.3;

const binOf = (r: number, g: number, b: number): number =>
  ((r >> COLOUR_SHIFT) * COLOUR_STEPS + (g >> COLOUR_SHIFT)) * COLOUR_STEPS + (b >> COLOUR_SHIFT);

/** Average over a square window, one axis at a time. */
function boxBlur(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (from: Float32Array, step: number, length: number, lineStep: number, lines: number): Float32Array => {
    const out = new Float32Array(from.length);
    for (let line = 0; line < lines; line++) {
      const base = line * lineStep;
      let sum = 0;
      for (let i = -radius; i < length; i++) {
        if (i + radius < length) sum += from[base + (i + radius) * step];
        if (i - radius - 1 >= 0) sum -= from[base + (i - radius - 1) * step];
        if (i >= 0) out[base + i * step] = sum / (2 * radius + 1);
      }
    }
    return out;
  };
  return pass(pass(src, 1, width, width, height), width, height, 1, width);
}

/**
 * Marks parts of the hole whose nearest edge is plain wall. `start` has the hole coloured in, so the
 * hole's own outline does not count as detail.
 */
function findPlain({ width, height }: FillImage, start: Uint8Array, hole: Float32Array): Float32Array {
  const detailed = new Float32Array(hole.length);
  for (const channel of [0, 1, 2]) {
    const values = hole.map((_, i) => start[i * 4 + channel]);
    const average = boxBlur(values, width, height, DETAIL_RADIUS);
    for (let y = DETAIL_RADIUS; y < height - DETAIL_RADIUS; y++) {
      for (let x = DETAIL_RADIUS; x < width - DETAIL_RADIUS; x++) {
        const i = y * width + x;
        if (!hole[i] && Math.abs(values[i] - average[i]) > DETAIL_LEVELS) detailed[i] = 1;
      }
    }
  }
  // Carry each edge's amount of detail inwards the same way colours are carried.
  const nearby = boxBlur(detailed, width, height, DETAIL_REACH);
  const rgba = new Uint8Array(hole.length * 4);
  for (let i = 0; i < hole.length; i++) rgba.set([Math.min(255, nearby[i] * 2550), 0, 0, hole[i] ? 0 : 255], i * 4);
  const carried = bleedEdges({ width, height, rgba });
  const plain = hole.map((_, i) => (carried[i * 4] < PLAIN_MAX_DETAIL * 2550 ? 1 : 0));
  return boxBlur(plain, width, height, SPREAD_RADIUS);
}

/** Colours seen around each tile of the picture, so a blue book on one side does not excuse a blue blob on the other. */
function localColours({ width, height, rgba }: FillImage, hole: Float32Array, near: Float32Array): (x: number, y: number) => Uint8Array {
  const tile = Math.max(1, Math.ceil(width / TILES_ACROSS));
  const [columns, rows] = [Math.ceil(width / tile), Math.ceil(height / tile)];
  const seen = Array.from({ length: columns * rows }, () => new Set<number>());
  for (let i = 0; i < hole.length; i++) {
    if (hole[i] || near[i] <= 0) continue;
    const at = Math.floor(Math.floor(i / width) / tile) * columns + Math.floor((i % width) / tile);
    seen[at].add(binOf(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]));
  }
  const gather = (column: number, row: number): Uint8Array => {
    // The middle of a large hole is far from any room, so widen the search until something is found.
    for (let reach = TILE_REACH; ; reach++) {
      const bins = new Set<number>();
      for (let r = Math.max(0, row - reach); r <= Math.min(rows - 1, row + reach); r++) {
        for (let c = Math.max(0, column - reach); c <= Math.min(columns - 1, column + reach); c++) {
          for (const bin of seen[r * columns + c]) bins.add(bin);
        }
      }
      if (bins.size > 0 || reach > columns) return withNeighbours(bins);
    }
  };
  const cache = new Map<number, Uint8Array>();
  return (x, y) => {
    const [column, row] = [Math.floor(x / tile), Math.floor(y / tile)];
    const key = row * columns + column;
    const colours = cache.get(key) ?? gather(column, row);
    cache.set(key, colours);
    return colours;
  };
}

function withNeighbours(bins: ReadonlySet<number>): Uint8Array {
  const out = new Uint8Array(COLOUR_STEPS ** 3);
  const isStep = (value: number): boolean => value >= 0 && value < COLOUR_STEPS;
  for (const bin of bins) {
    const [r, g, b] = [Math.floor(bin / COLOUR_STEPS ** 2), Math.floor(bin / COLOUR_STEPS) % COLOUR_STEPS, bin % COLOUR_STEPS];
    for (const dr of [-1, 0, 1]) {
      for (const dg of [-1, 0, 1]) {
        for (const db of [-1, 0, 1]) {
          if (isStep(r + dr) && isStep(g + dg) && isStep(b + db)) out[((r + dr) * COLOUR_STEPS + g + dg) * COLOUR_STEPS + b + db] = 1;
        }
      }
    }
  }
  return out;
}

/** Marks areas painted in colours the room does not have, or returns undefined if there are none. */
function findInventions(plate: FillImage, painted: Uint8Array, hole: Float32Array, near: Float32Array): Float32Array | undefined {
  const { width, height } = plate;
  const coloursAt = localColours(plate, hole, near);
  const strange = hole.map((isHole, i) => {
    if (!isHole) return 0;
    return coloursAt(i % width, Math.floor(i / width))[binOf(painted[i * 4], painted[i * 4 + 1], painted[i * 4 + 2])] ? 0 : 1;
  });
  const density = boxBlur(strange, width, height, SPREAD_RADIUS);
  if (!density.some((value) => value > MIN_DENSITY)) return undefined;
  // Grow the patch so the edges and shadow of the object go too, then soften its border.
  return boxBlur(density.map((value) => (value > MIN_DENSITY ? 1 : 0)), width, height, SPREAD_RADIUS);
}

/** Fills the hole with a smooth blend of the colours around it, at a small size. */
function smoothFill({ width, height, rgba }: FillImage, start: Uint8Array): { width: number; height: number; rgb: Float32Array } {
  const w = Math.min(SMOOTH_WIDTH, width);
  const h = Math.max(1, Math.round((w * height) / width));
  const rgb = new Float32Array(w * h * 3);
  const free: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const source = Math.floor(((y + 0.5) * height) / h) * width + Math.floor(((x + 0.5) * width) / w);
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = start[source * 4 + c];
      if (rgba[source * 4 + 3] < 128) free.push(i);
    }
  }
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    for (const i of free) {
      const x = i % w;
      const around = [x > 0 ? i - 1 : i, x < w - 1 ? i + 1 : i, i >= w ? i - w : i, i < w * (h - 1) ? i + w : i];
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = around.reduce((sum, n) => sum + rgb[n * 3 + c], 0) / 4;
    }
  }
  return { width: w, height: h, rgb };
}

function sample({ width, height, rgb }: { width: number; height: number; rgb: Float32Array }, u: number, v: number, c: number): number {
  const x = Math.min(width - 1, Math.max(0, u * width - 0.5));
  const y = Math.min(height - 1, Math.max(0, v * height - 0.5));
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [x1, y1] = [Math.min(width - 1, x0 + 1), Math.min(height - 1, y0 + 1)];
  const [fx, fy] = [x - x0, y - y0];
  const at = (px: number, py: number): number => rgb[(py * width + px) * 3 + c];
  return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
}

/**
 * On plain walls the fill model sometimes invents an object. Its colours give it away, because they
 * appear nowhere in that part of the room. Those areas are replaced with a smooth blend of the wall. Next
 * to plain wall the smooth blend is always used, since it also matches the shade better.
 * `plate` is the room with alpha 0 in the hole, `start` the same picture with the hole roughly
 * coloured in, and `painted` the model's RGBA answer.
 */
export function removeInventions(plate: FillImage, start: Uint8Array, painted: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const { width, height, rgba } = plate;
  const hole = Float32Array.from({ length: width * height }, (_, i) => (rgba[i * 4 + 3] < 128 ? 1 : 0));
  const near = boxBlur(hole, width, height, Math.round(width * BAND_SHARE));
  const plain = findPlain(plate, start, hole);
  const invented = findInventions(plate, painted, hole, near);
  const smooth = smoothFill(plate, start);
  const out = painted.slice();
  for (let i = 0; i < hole.length; i++) {
    const amount = hole[i] * Math.max(plain[i], invented ? Math.min(1, invented[i] / FULL_DENSITY) : 0);
    if (amount === 0) continue;
    const [u, v] = [((i % width) + 0.5) / width, (Math.floor(i / width) + 0.5) / height];
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(painted[i * 4 + c] * (1 - amount) + sample(smooth, u, v, c) * amount);
  }
  return out;
}
