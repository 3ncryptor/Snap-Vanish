import { byStrictness, NOTHING, type GestureDetector, type GestureReading } from './gesture';
import { gap, type HandShape, type Spot } from './hand-shape';
import type { HandTrack } from './hand-tracks';

/**
 * Doctor Strange's sling ring: one hand held up and still while the other draws a circle with its
 * fingers out. Asking for both hands is what keeps ordinary talking hands from opening portals.
 */
const MAX_WINDOW_MS = 3400;
const MIN_DRAWING_MS = 550;
const MIN_POINTS = 9;
/** Circle size in palms of the drawing hand. */
const MIN_RADIUS = 0.42;
const MAX_WOBBLE = 0.3;
/** The short side of the drawn shape divided by the long side. Waving is a flat line. */
const MIN_ROUNDNESS = 0.5;
const MAX_BACKWARDS = 0.12;
const MIN_POINTING_SHARE = 0.7;
const POINTING = 0.78;
/** How far the still hand may drift, in its own palms, and how much of the time it must be seen. */
const MAX_DRIFT = 0.55;
const MIN_SEEN_SHARE = 0.5;
/** Turns before sparks appear. */
const SPARK_TURNS = 0.3;

interface Circle {
  readonly turns: number;
  readonly center: Spot;
  readonly radius: number;
}

function fitCircle(points: readonly Spot[]): Circle | undefined {
  // Least squares: the average of the points would sit off centre whenever the circle is not finished.
  const mean = points.reduce((sum, p) => ({ x: sum.x + p.x / points.length, y: sum.y + p.y / points.length }), { x: 0, y: 0 });
  let [xx, yy, xy, xz, yz, zz] = [0, 0, 0, 0, 0, 0];
  for (const p of points) {
    const [x, y] = [p.x - mean.x, p.y - mean.y];
    const z = x * x + y * y;
    xx += x * x; yy += y * y; xy += x * y; xz += x * z; yz += y * z; zz += z;
  }
  const determinant = 2 * (xx * yy - xy * xy);
  if (Math.abs(determinant) < 1e-12) return undefined;
  const [cx, cy] = [(yy * xz - xy * yz) / determinant, (xx * yz - xy * xz) / determinant];
  const center = { x: cx + mean.x, y: cy + mean.y };
  const radius = Math.sqrt(cx * cx + cy * cy + zz / points.length);

  const spread = Math.sqrt(((xx - yy) / 2) ** 2 + xy ** 2);
  const roundness = Math.sqrt(Math.max(0, (xx + yy) / 2 - spread) / ((xx + yy) / 2 + spread || 1));
  const wobble = Math.sqrt(points.reduce((sum, p) => sum + (gap(p, center) - radius) ** 2, 0) / points.length) / radius;
  let [turned, back] = [0, 0];
  const steps = points.slice(1).map((p, i) => {
    const [a, b] = [Math.atan2(points[i].y - center.y, points[i].x - center.x), Math.atan2(p.y - center.y, p.x - center.x)];
    return Math.atan2(Math.sin(b - a), Math.cos(b - a));
  });
  for (const step of steps) turned += step;
  for (const step of steps) if (Math.sign(step) !== Math.sign(turned)) back += Math.abs(step);
  const turns = Math.abs(turned) / (Math.PI * 2);
  const isRound = turns < 0.7 || roundness >= MIN_ROUNDNESS;
  if (!isRound || wobble > MAX_WOBBLE || back > MAX_BACKWARDS * Math.abs(turned)) return undefined;
  return { turns, center, radius };
}

function isHeldStill({ shapes }: HandTrack, from: number, frames: number): boolean {
  const seen = shapes.filter((shape) => shape.time >= from);
  if (seen.length < frames * MIN_SEEN_SHARE) return false;
  const middle = seen[Math.floor(seen.length / 2)];
  const isPointing = seen.filter(({ straight }) => straight[0] >= POINTING && straight[1] >= POINTING).length >= seen.length * MIN_POINTING_SHARE;
  return isPointing && middle.rise > 0.5 && seen.every((shape) => gap(shape.palm, middle.palm) <= middle.size * MAX_DRIFT);
}

const isPointing = ({ straight }: HandShape): boolean => straight[0] >= POINTING;

export interface DrawnCircle extends Circle {
  readonly stretch: readonly HandShape[];
}

/** The most complete circle this hand's finger has been drawing up to now. `isAllowed` can turn a stretch of time down. */
export function drawnCircle(drawing: HandTrack, time: number, isAllowed: (stretch: readonly HandShape[]) => boolean = () => true): DrawnCircle | undefined {
  let best: DrawnCircle | undefined;
  const recent = drawing.shapes.filter((shape) => time - shape.time <= MAX_WINDOW_MS);
  // Try ever longer stretches ending now, because the hand first travels to where the circle starts.
  for (let start = recent.length - MIN_POINTS; start >= 0; start -= 2) {
    const stretch = recent.slice(start);
    if (stretch.filter(isPointing).length < stretch.length * MIN_POINTING_SHARE) break;
    const circle = fitCircle(stretch.map(({ tip }) => tip));
    const { size } = stretch[stretch.length - 1];
    if (!circle || circle.turns < SPARK_TURNS || circle.radius < size * MIN_RADIUS || circle.radius > 0.6) continue;
    if (!isAllowed(stretch)) break;
    if (circle.turns > (best?.turns ?? 0)) best = { ...circle, stretch };
  }
  return best;
}

export class PortalGesture implements GestureDetector {
  read(hands: readonly HandTrack[], time: number, sensitivity: number): GestureReading {
    const needed = byStrictness(1.7, 1, sensitivity);
    let best: GestureReading = NOTHING;
    for (const drawing of hands) {
      const others = hands.filter((other) => other !== drawing);
      if (others.length === 0) continue;
      const circle = drawnCircle(drawing, time, (stretch) => others.some((other) => isHeldStill(other, stretch[0].time, stretch.length)));
      if (!circle) continue;
      const { turns, center, radius, stretch } = circle;
      const isLongEnough = time - stretch[0].time >= MIN_DRAWING_MS;
      const progress = Math.min(isLongEnough ? 1 : 0.95, turns / needed);
      if (progress > best.progress) best = { progress, spot: { ...center, radius }, path: stretch.map((shape) => ({ ...shape.tip, time: shape.time })) };
    }
    return best;
  }
}
