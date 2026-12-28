import { byStrictness, NOTHING, type GestureDetector, type GestureReading } from './gesture';
import { isOpen, type HandShape } from './hand-shape';
import type { HandTrack } from './hand-tracks';

/**
 * Homer backing into the hedge: both palms up, then slowly away from the camera. Both hands have to
 * get smaller together and stay open throughout, so leaning back in a chair does nothing.
 */
const WINDOW_MS = 3200;
const MIN_HOLD_MS = 250;
const MIN_RETREAT_MS = 450;
const MIN_RISE = 1;
const MIN_OPEN_SHARE = 0.85;
/** How different the two hands' shrinking may be. */
const MAX_UNEVEN = 0.12;
const SMOOTH = 5;

const median = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

interface Retreat {
  readonly share: number;
  readonly since: number;
}

/** The newest stretch in which the palm was up and open. */
function raised(shapes: readonly HandShape[], time: number): readonly HandShape[] {
  const recent = shapes.filter((shape) => time - shape.time <= WINDOW_MS);
  const isRaised = (shape: HandShape): boolean => isOpen(shape) && shape.rise >= MIN_RISE;
  const start = recent.findIndex((_, i) => {
    const rest = recent.slice(i);
    return isRaised(recent[i]) && rest.filter(isRaised).length >= rest.length * MIN_OPEN_SHARE;
  });
  return start < 0 ? [] : recent.slice(start);
}

/** How small the palm is now compared with the largest it was. */
function retreat(shapes: readonly HandShape[]): Retreat {
  const smooth = shapes.slice(SMOOTH - 1).map((shape, i) => ({ time: shape.time, size: median(shapes.slice(i, i + SMOOTH).map(({ size }) => size)) }));
  if (smooth.length === 0) return { share: 1, since: Infinity };
  const largest = smooth.reduce((best, one) => (one.size >= best.size ? one : best));
  return { share: smooth[smooth.length - 1].size / largest.size, since: largest.time };
}

export class HedgeGesture implements GestureDetector {
  read(hands: readonly HandTrack[], time: number, sensitivity: number): GestureReading {
    if (hands.length !== 2) return NOTHING;
    const palms = hands.map(({ shapes }) => raised(shapes, time));
    if (palms.some((shapes) => shapes.length < SMOOTH || time - shapes[0].time < MIN_HOLD_MS)) return NOTHING;
    const needed = byStrictness(0.74, 0.87, sensitivity);
    const [a, b] = palms.map(retreat);
    if (Math.abs(a.share - b.share) > MAX_UNEVEN) return { progress: 0.2 };
    const progress = Math.min(1, Math.max(0, (1 - Math.max(a.share, b.share)) / (1 - needed)));
    const isSlow = time - Math.max(a.since, b.since) >= MIN_RETREAT_MS;
    return { progress: 0.2 + 0.8 * (isSlow ? progress : Math.min(progress, 0.9)) };
  }
}
