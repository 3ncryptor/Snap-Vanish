import type { Hand } from '../../shared/protocol';

/**
 * Finds the motion of a finger snap in hand landmarks.
 *
 * Before a snap the middle finger is stretched out and pressed on the thumb. At the snap it whips down
 * towards the wrist, and the thumb and middle fingertip end up further apart. How much of each shows
 * depends on the camera angle, so the score adds both. Lengths are in palms (wrist to middle knuckle),
 * which makes the score independent of hand size and distance from the camera.
 *
 * There are two readings of every movement. `clear` is strict enough to act on by itself. `hint` also
 * accepts a blurred or half-seen snap, so it only counts together with the sound of a click.
 */
export interface SnapReading {
  readonly clear: number;
  readonly hint: number;
}

interface Sample {
  readonly time: number;
  readonly thumbToMiddle: number;
  readonly middleToWrist: number;
}

interface Track {
  readonly x: number;
  readonly y: number;
  readonly samples: readonly Sample[];
}

const WRIST = 0;
const THUMB_TIP = 4;
const MIDDLE_KNUCKLE = 9;
const MIDDLE_TIP = 12;

const HISTORY_MS = 700;
const PRIMED_WINDOW_MS = 450;
const MAX_RELEASE_MS = 170;
const MIN_PRIMED_SAMPLES = 3;
const MIN_PRIMED_MS = 60;
/** Without a sound to back it up, the fingers must have pressed for longer. Curling fingers only pass by. */
const MIN_CLEAR_PRIMED_MS = 160;
const PRIMED_MAX_THUMB_GAP = 0.68;
const PRIMED_MIN_REACH = 1.0;
const RELEASED_MAX_REACH = 1.02;
/** Tracked from some angles the finger never looks that low, but it still loses this much of its reach. */
const RELEASED_REACH_SHARE = 0.75;
const MIN_REACH_DROP = 0.15;
const STILL_UP_FRACTION = 0.3;
const REACH_DROP_SCALE = 0.5;
const THUMB_GAP_SCALE = 0.6;
/** For a hint: how far apart thumb and finger must spring when the drop itself was not seen. */
/** In a snap the thumb and finger never end up closer than they started. In a hand that curls up, they do. */
const CLEAR_MIN_SPREAD = -0.12;
/** A snap lets go suddenly: the finger moves at least this many times faster than just before. */
const MIN_SUDDENNESS = 2;
const BEFORE_RELEASE_MS = 130;
const HINT_MIN_SPREAD = 0.35;
const HINT_MIN_SCORE = 0.45;
/** Fast fingers blur, and the tracker can lose the whole hand for this long in the middle of a snap. */
const MAX_LOST_MS = 270;
const SAME_HAND_DISTANCE = 0.25;

const distance = (points: Float32Array, a: number, b: number): number =>
  Math.hypot(points[a * 3] - points[b * 3], points[a * 3 + 1] - points[b * 3 + 1], points[a * 3 + 2] - points[b * 3 + 2]);

function quantile(values: readonly number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * fraction)];
}

function measure(points: Float32Array, time: number): Sample | undefined {
  const palm = distance(points, WRIST, MIDDLE_KNUCKLE);
  if (!(palm > 0)) return undefined;
  return {
    time,
    thumbToMiddle: distance(points, THUMB_TIP, MIDDLE_TIP) / palm,
    middleToWrist: distance(points, MIDDLE_TIP, WRIST) / palm,
  };
}

const isPrimed = (s: Sample): boolean => s.thumbToMiddle <= PRIMED_MAX_THUMB_GAP && s.middleToWrist >= PRIMED_MIN_REACH;

/** How snap-like a move from the primed pose to `released` is. 0 means it is not a snap. */
function scoreRelease(samples: readonly Sample[], released: Omit<Sample, 'time'>, first: Sample, isHint: boolean): number {
  const before = samples.filter((s) => s.time < first.time);
  const primed = before.filter((s) => first.time - s.time <= PRIMED_WINDOW_MS && isPrimed(s));
  if (primed.length < MIN_PRIMED_SAMPLES) return 0;
  if (primed[primed.length - 1].time - primed[0].time < (isHint ? MIN_PRIMED_MS : MIN_CLEAR_PRIMED_MS)) return 0;

  // Near the top of the range, so a finger already on its way down does not lower the bar.
  const primedReach = quantile(primed.map((s) => s.middleToWrist), 0.8);
  const drop = primedReach - released.middleToWrist;
  const spread = released.thumbToMiddle - quantile(primed.map((s) => s.thumbToMiddle), 0.5);
  if (!isHint && spread < CLEAR_MIN_SPREAD) return 0;
  const isLow = released.middleToWrist <= Math.max(RELEASED_MAX_REACH, primedReach * RELEASED_REACH_SHARE);
  const hasDropped = isLow && drop >= MIN_REACH_DROP;
  if (!hasDropped && !(isHint && spread >= HINT_MIN_SPREAD)) return 0;

  // The whole move must be fast. A hand closing slowly passes through the same poses.
  const lastUp = hasDropped
    ? primed.filter((s) => s.middleToWrist >= primedReach - drop * STILL_UP_FRACTION).pop()
    : primed[primed.length - 1];
  if (!lastUp) return 0;
  const wasLost = isHint && before[before.length - 1] === lastUp;
  if (first.time - lastUp.time > (wasLost ? MAX_LOST_MS : MAX_RELEASE_MS)) return 0;
  if (!isHint) {
    const earlier = primed.find((s) => lastUp.time - s.time <= BEFORE_RELEASE_MS) ?? lastUp;
    const speedBefore = (earlier.middleToWrist - lastUp.middleToWrist) / Math.max(1, lastUp.time - earlier.time);
    const speed = (lastUp.middleToWrist - released.middleToWrist) / (first.time - lastUp.time);
    if (speed < speedBefore * MIN_SUDDENNESS) return 0;
  }
  return Math.max(0, drop) / REACH_DROP_SCALE + spread / THUMB_GAP_SCALE;
}

/** Reads the newest movement. Recorded real snaps have a clear score of 0.7 to 2.5. */
export function readSnap(samples: readonly Sample[]): SnapReading {
  const [previous, latest] = samples.slice(-2);
  if (!previous || !latest) return { clear: 0, hint: 0 };
  // Two released samples in a row, because single-frame tracking glitches look like a release.
  const both = {
    middleToWrist: Math.max(previous.middleToWrist, latest.middleToWrist),
    thumbToMiddle: (previous.thumbToMiddle + latest.thumbToMiddle) / 2,
  };
  const clear = scoreRelease(samples, both, previous, false);
  const hint = Math.max(clear, scoreRelease(samples, both, previous, true), scoreRelease(samples, latest, latest, true));
  return { clear, hint: hint >= HINT_MIN_SCORE ? hint : 0 };
}

export class SnapDetector {
  private tracks: readonly Track[] = [];

  /** Feeds one frame of hands and reads the best movement in it. */
  update(hands: readonly Hand[], time: number): SnapReading {
    const unclaimed = new Set(this.tracks);
    const updated = hands.flatMap((hand): Track[] => {
      const sample = measure(hand.points, time);
      if (!sample) return [];
      const near = [...unclaimed]
        .map((track) => ({ track, gap: Math.hypot(track.x - hand.x, track.y - hand.y) }))
        .filter(({ gap }) => gap < SAME_HAND_DISTANCE)
        .sort((a, b) => a.gap - b.gap)[0]?.track;
      if (near) unclaimed.delete(near);
      const history = (near?.samples ?? []).filter((s) => time - s.time <= HISTORY_MS);
      return [{ x: hand.x, y: hand.y, samples: [...history, sample] }];
    });
    const waiting = [...unclaimed].filter((track) => time - track.samples[track.samples.length - 1].time <= MAX_LOST_MS);
    this.tracks = [...updated, ...waiting];

    const readings = updated.map((track) => readSnap(track.samples));
    return {
      clear: Math.max(0, ...readings.map(({ clear }) => clear)),
      hint: Math.max(0, ...readings.map(({ hint }) => hint)),
    };
  }

  /** Thumb and middle finger are pressed together right now, so a snap may be about to happen. */
  get isPrimed(): boolean {
    return this.tracks.some(({ samples }) => isPrimed(samples[samples.length - 1]));
  }

  reset(): void {
    this.tracks = [];
  }
}
