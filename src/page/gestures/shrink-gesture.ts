import { byStrictness, NOTHING, type GestureDetector, type GestureReading } from './gesture';
import { gap, type HandShape } from './hand-shape';
import type { HandTrack } from './hand-tracks';

/**
 * Ant-Man: show a size between thumb and finger, then close it slowly to nothing. The other fingers
 * stay folded and the hand stays put, so picking something up or an OK sign does nothing.
 */
const WINDOW_MS = 3600;
const MIN_SHOWN_MS = 260;
/** Quicker than this is a pinch or a snap, slower is a hand at rest. */
const MIN_CLOSING_MS = 200;
const MAX_CLOSING_MS = 2600;
const MAX_DRIFT = 0.6;
const MIN_FOLDED_SHARE = 0.8;
const FOLDED = 0.8;
const THUMB_OUT = 0.55;
const THUMB_CLEAR = 0.6;
const CLEARLY_WIDE = 1.2;
/** How far the gap may open again on its way down, in palms. */
const MAX_REOPEN = 0.22;

/** In a fist the index finger is folded too, which would otherwise look like a closed pinch. */
const REACHING = 0.6;
const MAX_FLEX = 0.13;
/** Leaves room for a frame that the tracker got wrong. */
const MIN_STEADY_SHARE = 0.85;
/** Closing starts once the gap is this much smaller than it was shown. */
const STARTS_CLOSING = 0.9;

const isFolded = ({ straight }: HandShape): boolean => (straight[1] + straight[2] + straight[3]) / 3 <= FOLDED && straight[2] <= 0.88;

export class ShrinkGesture implements GestureDetector {
  read(hands: readonly HandTrack[], time: number, sensitivity: number): GestureReading {
    const wide = byStrictness(0.95, 0.72, sensitivity);
    const shutAtMost = byStrictness(0.2, 0.32, sensitivity);
    const shutShare = byStrictness(0.38, 0.54, sensitivity);
    const holdMs = byStrictness(450, 230, sensitivity);
    let best: GestureReading = NOTHING;
    for (const { shapes } of hands) {
      const recent = shapes.filter((shape) => time - shape.time <= WINDOW_MS);
      const now = recent[recent.length - 1];
      const isShown = (shape: HandShape): boolean => isFolded(shape) && shape.pinch >= wide && shape.straight[0] >= 0.7 && shape.thumbOut >= THUMB_OUT;
      const lastShown = recent.findLastIndex(isShown);
      if (lastShown < 0) continue;
      const shownAt = recent[lastShown].time;
      const shown = recent.slice(0, lastShown + 1).filter((shape) => shownAt - shape.time <= 700).filter(isShown);
      if (shownAt - shown[0].time < MIN_SHOWN_MS) continue;
      const closing = recent.slice(lastShown);
      const widest = Math.max(...shown.map(({ pinch }) => pinch));
      // Seen from a distance, or in front of a face, touching fingers still look a little apart to the tracker.
      // The thumb then stays clear of the fist, which it does not after a snap or in a fist.
      const isShut = ({ pinch, straight, thumbOut }: HandShape): boolean =>
        straight[0] >= REACHING && (pinch <= shutAtMost || (widest >= CLEARLY_WIDE && pinch <= widest * shutShare && thumbOut >= THUMB_CLEAR));
      const startedAt = recent[recent.findLastIndex((shape) => isShown(shape) && shape.pinch >= widest * STARTS_CLOSING)].time;
      const isStill = closing.every((shape) => gap(shape.palm, now.palm) <= now.size * MAX_DRIFT);
      if (!isStill || closing.filter(isFolded).length < closing.length * MIN_FOLDED_SHARE) continue;
      const firstShut = closing.findIndex(isShut);
      const path = firstShut < 0 ? closing : closing.slice(0, firstShut + 1);
      let smallest = Infinity;
      const isSteady = path.every(({ pinch }) => {
        smallest = Math.min(smallest, pinch);
        return pinch <= smallest + MAX_REOPEN;
      });
      if (!isSteady || path[path.length - 1].time - startedAt > MAX_CLOSING_MS) continue;
      const closed = Math.min(1, Math.max(0, (wide - now.pinch) / (wide - Math.max(shutAtMost, widest * shutShare))));
      let progress = 0.4 + 0.4 * closed;
      if (firstShut >= 0) {
        if (closing[firstShut].time - startedAt < MIN_CLOSING_MS) continue;
        const shutAt = closing[firstShut].time;
        const held = closing.slice(firstShut);
        const stillShut = held.filter((shape) => isShut({ ...shape, pinch: shape.pinch * 0.87 }) || shape.pinch <= shutAtMost * 1.4);
        const settled = held.filter((shape) => time - shape.time <= holdMs);
        const steady = settled.filter(({ straight }) => Math.abs(straight[0] - now.straight[0]) <= MAX_FLEX);
        const isHeld = stillShut.length >= held.length * MIN_STEADY_SHARE && steady.length >= settled.length * MIN_STEADY_SHARE;
        if (!isHeld || now.straight[0] < REACHING) continue;
        progress = Math.min(1, 0.8 + 0.2 * ((time - shutAt) / holdMs));
      }
      if (progress > best.progress) best = { progress, spot: { x: now.tip.x, y: now.tip.y, radius: now.size * 0.4 } };
    }
    return best;
  }
}
