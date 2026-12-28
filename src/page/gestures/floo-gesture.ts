import { byStrictness, NOTHING, type GestureDetector, type GestureReading } from './gesture';
import { gap, isFist, openness, type HandShape } from './hand-shape';
import type { HandTrack } from './hand-tracks';

/**
 * Harry Potter's Floo powder: a fist held up, thrown down hard, opening on the way. Lowering a fist
 * slowly, or opening it without a throw, does nothing.
 */
const MIN_HOLD_MS = 220;
const MAX_HOLD_SPEED = 0.0028; // palms per millisecond
const MAX_THROW_MS = 420;
/** Sideways movement allowed in the throw, as a share of the fall. */
const MAX_SIDEWAYS = 0.5;
const MIN_FALL_SPEED = 0.0036; // palms per millisecond, at its fastest
const OPEN_WITHIN_MS = 800;
const OPEN = 0.82;
const HOLD_PROGRESS = 0.5;

/** The last moment of the newest stretch in which the hand was a fist and held still. */
function heldFist(shapes: readonly HandShape[], before: number): HandShape | undefined {
  let last: HandShape | undefined;
  let first: HandShape | undefined;
  for (let i = shapes.length - 1; i > 0; i--) {
    const [shape, previous] = [shapes[i], shapes[i - 1]];
    if (shape.time > before) continue;
    const speed = gap(shape.palm, previous.palm) / shape.size / Math.max(1, shape.time - previous.time);
    if (isFist(shape) && speed <= MAX_HOLD_SPEED) {
      last ??= shape;
      first = shape;
      if (last.time - first.time >= MIN_HOLD_MS) return last;
    } else {
      last = undefined;
      first = undefined;
    }
  }
  return undefined;
}

export class FlooGesture implements GestureDetector {
  read(hands: readonly HandTrack[], time: number, sensitivity: number): GestureReading {
    const drop = byStrictness(1.5, 0.85, sensitivity);
    let best: GestureReading = NOTHING;
    for (const { shapes } of hands) {
      const now = shapes[shapes.length - 1];
      const held = heldFist(shapes, time);
      if (!held || time - held.time > OPEN_WITHIN_MS) continue;
      if (best.progress < HOLD_PROGRESS) best = { progress: HOLD_PROGRESS };
      const after = shapes.filter((shape) => shape.time > held.time);
      const fell = after.find((shape) => (shape.palm.y - held.palm.y) / held.size >= drop);
      if (!fell || openness(now) < OPEN || now.palm.y - held.palm.y < drop * held.size * 0.7) continue;
      // Time the fall itself. The hand may first lift a little, as arms do before a throw.
      const top = after.filter((shape) => shape.time <= fell.time).reduce((high, shape) => (shape.palm.y <= high.palm.y + held.size * 0.1 ? shape : high), held);
      if (fell.time - top.time > MAX_THROW_MS) continue;
      if (Math.abs(fell.palm.x - top.palm.x) > (fell.palm.y - top.palm.y) * MAX_SIDEWAYS) continue;
      const falling = shapes.filter((shape) => shape.time >= top.time && shape.time <= fell.time + 100);
      const fastest = Math.max(...falling.slice(1).map((shape, i) => (shape.palm.y - falling[i].palm.y) / held.size / (shape.time - falling[i].time)));
      if (fastest < MIN_FALL_SPEED) continue;
      return { progress: 1, spot: { x: now.palm.x, y: now.palm.y, radius: now.size } };
    }
    return best;
  }
}
