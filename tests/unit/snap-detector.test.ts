import { describe, expect, test } from 'vitest';
import { SnapConfirmer } from '../../src/page/gestures/snap-confirm';
import { SnapDetector } from '../../src/page/gestures/snap-detector';
import type { Hand } from '../../src/shared/protocol';
import { loadHands, type Frames } from './fixtures';

/** Times, in seconds, at which snaps are found by sight alone, or by sight plus the sound of each click. */
function run(frames: Frames, fps: number, { sensitivity = 0.6, clicks = [] as readonly number[], from = 0 } = {}): number[] {
  const detector = new SnapDetector();
  const confirmer = new SnapConfirmer();
  const waiting = [...clicks];
  let quietUntil = 0;
  return frames.flatMap((hands, i) => {
    const time = i / fps;
    if (time < quietUntil) return [];
    const isClick = waiting.length > 0 && time >= waiting[0] && Boolean(waiting.shift());
    const isSnap = (isClick && confirmer.click(time * 1000)) || confirmer.seen(detector.update(hands, time * 1000), time * 1000, { sensitivity });
    if (!isSnap || time < from) return [];
    detector.reset();
    quietUntil = time + 0.6;
    return [time];
  });
}

const lerp = (a: Hand, b: Hand, t: number): Hand => ({ ...a, points: a.points.map((v, i) => v + (b.points[i] - v) * t) });

/** alt opens in the middle of an earlier snap, so start listening after it. */
const FROM = 0.7;
const CLICKS: Readonly<Record<string, readonly number[]>> = { snapping: [1.07], alt: [1.17, 2.37, 3.47] };

function expectSnaps(found: readonly number[], expected: readonly number[]): void {
  for (const time of expected) expect(found.some((t) => Math.abs(t - time) < 0.3), `snap at ${time}s, found ${found}`).toBe(true);
}

describe('real snaps, seen and heard', () => {
  test.each(['snapping', 'alt', 'snapping-mirror', 'alt-mirror', 'snapping-blur', 'alt-blur', 'snapping-brightened'])('finds every snap in %s', (clip) => {
    const { frames, fps } = loadHands(clip);
    const clicks = CLICKS[clip.split('-')[0]];
    expectSnaps(run(frames, fps, { clicks, from: FROM }), clicks);
  });

  test('still works at 15 frames per second', () => {
    for (const clip of ['snapping', 'alt']) {
      const { frames, fps } = loadHands(clip);
      for (const offset of [0, 1]) expectSnaps(run(frames.filter((_, i) => i % 2 === offset), fps / 2, { clicks: CLICKS[clip], from: FROM }), CLICKS[clip]);
    }
  });

  test('an obvious snap is found by sight alone', () => {
    for (const clip of ['snapping', 'snapping-mirror']) {
      const { frames, fps } = loadHands(clip);
      expect(run(frames, fps)).toHaveLength(1);
    }
  });
});

describe('movements that are not snaps', () => {
  const { frames } = loadHands('snapping');
  const pinched = frames[17][0];
  const released = frames[45][0];
  const mirrorTime = [...frames].reverse();

  test.each(['sixseven', 'wave'])('ignores the gestures in %s', (clip) => {
    const { frames: gesture, fps } = loadHands(clip);
    expect(run(gesture, fps, { sensitivity: 1 })).toEqual([]);
  });

  test.each(['sixseven', 'wave'])('ignores %s even with a click every fifth of a second', (clip) => {
    const { frames: gesture, fps } = loadHands(clip);
    const clicks = Array.from({ length: 30 }, (_, i) => i / 5);
    expect(run(gesture, fps, { clicks })).toEqual([]);
  });

  test('ignores a snap played backwards, where the finger opens out', () => {
    expect(run(mirrorTime, 30, { sensitivity: 1 })).toEqual([]);
  });

  test('ignores a slow move from pinch to fist', () => {
    const slow = Array.from({ length: 60 }, (_, i) => [lerp(pinched, released, Math.min(1, Math.max(0, (i - 15) / 20)))]);
    expect(run(slow, 30, { sensitivity: 1 })).toEqual([]);
  });

  test('ignores a one-frame tracking glitch', () => {
    const glitch = Array.from({ length: 40 }, (_, i) => [i === 20 ? released : pinched]);
    expect(run(glitch, 30, { sensitivity: 1 })).toEqual([]);
  });

  test('ignores a held fist, a held pinch and an empty picture', () => {
    for (const hands of [[released], [pinched], []]) expect(run(Array.from({ length: 60 }, () => hands), 30, { sensitivity: 1 })).toEqual([]);
  });

  test('ignores a fist that appears elsewhere when a pinching hand leaves', () => {
    const swap = Array.from({ length: 40 }, (_, i) => [i < 20 ? { ...pinched, x: 0.1 } : { ...released, x: 0.8 }]);
    expect(run(swap, 30, { sensitivity: 1 })).toEqual([]);
  });
});
