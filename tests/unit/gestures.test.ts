import { describe, expect, test } from 'vitest';
import { GestureReader } from '../../src/page/gestures/gesture-reader';
import { blendPose, POSES, type HandPose, type Placement } from '../../src/shared/hand-model';
import { GUIDE_SECONDS } from '../../src/shared/guides';
import type { Hand } from '../../src/shared/protocol';
import type { VanishId } from '../../src/shared/vanishes';
import { loadHands, type Frames } from './fixtures';
import { ASPECT, guideFrames, poseHand } from './synthetic';

const REST_SECONDS = 1;

/** Every gesture found, with its time in seconds. */
function find(frames: Frames, { fps = 30, sensitivity = 0.6 } = {}): { id: VanishId; time: number }[] {
  const reader = new GestureReader();
  let quietUntil = 0;
  return frames.flatMap((hands, i) => {
    const time = i / fps;
    if (time < quietUntil) return [];
    const { id, progress } = reader.read(hands, time * 1000, { sensitivity, isEnabled: () => true, aspect: ASPECT });
    if (progress < 1) return [];
    reader.reset();
    quietUntil = time + REST_SECONDS;
    return [{ id, time }];
  });
}
const names = (frames: Frames, options = {}): VanishId[] => find(frames, options).map(({ id }) => id);

const MOVIE_GESTURES = ['portal', 'floo', 'hedge', 'shrink'] as const;

describe('the guides, seen by the real hand tracker on a blurred, dim or distant picture', () => {
  for (const id of MOVIE_GESTURES) {
    test.each(['plain', 'blur', 'far', 'dim', 'fast', 'slow'])(`${id}: %s`, (variant) => {
      const { frames } = loadHands(`guides/${id}-${variant}`);
      expect(names(frames)[0]).toBe(id);
      expect(new Set(names(frames)).size).toBe(1);
    });
  }
});

// With a face behind the hand, the tracker never sees touching fingers as fully closed.
test('Ant-Man\'s pinch in front of a face, as tracked in a meeting', () => {
  expect(names(loadHands('guides/shrink-live').frames)).toEqual(['shrink']);
});

describe('the guides themselves', () => {
  test.each(MOVIE_GESTURES)('%s starts its own vanish and no other, at any speed and frame rate', (id) => {
    for (const fps of [15, 30]) {
      for (const speed of [0.75, 1, 1.3]) expect(new Set(names(guideFrames(id, GUIDE_SECONDS[id], { fps, speed }), { fps }))).toEqual(new Set([id]));
    }
  });

  test.each(MOVIE_GESTURES)('%s does nothing when it is switched off', (id) => {
    const reader = new GestureReader();
    const isDone = guideFrames(id, GUIDE_SECONDS[id]).some((hands, i) => {
      const reading = reader.read(hands, (i * 1000) / 30, { sensitivity: 1, isEnabled: (one) => one !== id && one !== 'dust', aspect: ASPECT });
      return reading.progress >= 1;
    });
    expect(isDone).toBe(false);
  });
});

const place = (x: number, y: number, more: Partial<Placement> = {}): Placement => ({ x, y, scale: 1, turn: [0, 0, 0], isMirrored: false, ...more });
const film = (seconds: number, draw: (time: number) => Hand[]): Hand[][] => Array.from({ length: seconds * 30 }, (_, i) => draw(i / 30));
const ramp = (time: number, from: number, to: number): number => Math.min(1, Math.max(0, (time - from) / (to - from)));

describe('things people do in meetings', () => {
  const cases: Record<string, Hand[][]> = {
    'a thumbs-up that is lowered': film(3, (t) => [poseHand(blendPose(POSES.thumbUp, POSES.fist, ramp(t, 1.4, 1.7)), place(0, -0.4 - ramp(t, 1.3, 1.8) * 1.6, { turn: [-8, 24, 72] }))]),
    'a thumbs-up that opens': film(3, (t) => [poseHand(blendPose(POSES.thumbUp, POSES.open, ramp(t, 1.4, 1.7)), place(0, -0.4, { turn: [-8, 24, 72] }))]),
    'a raised hand': film(4, (t) => [poseHand(POSES.open, place(0, -2.4 + ramp(t, 0.3, 0.8) * 2 - ramp(t, 2.5, 3) * 2))]),
    'waving with one hand': film(4, (t) => [poseHand(POSES.open, place(Math.sin(t * 9) * 0.5, -0.8, { turn: [0, 0, Math.sin(t * 9) * 20] }))]),
    'waving with both hands': film(4, (t) => [1, -1].map((side) => poseHand(POSES.open, place(side * 1.4 + Math.sin(t * 9) * 0.4, -0.8, { isMirrored: side === 1, turn: [0, 0, Math.sin(t * 9) * 20] })))),
    'counting on the fingers': film(4, (t) => [poseHand(blendPose(POSES.fist, t < 2 ? POSES.twoFingers : POSES.open, Math.abs(Math.sin(t * 2))), place(0, -0.8))]),
    'a fist lowered slowly': film(3, (t) => [poseHand(blendPose(POSES.fist, POSES.open, ramp(t, 2, 2.4)), place(0, 0.4 - ramp(t, 0.6, 2.2) * 2))]),
    'an OK sign': film(3, (t) => [poseHand({ ...POSES.open, curls: [blendPose(POSES.open, POSES.pinchShut, ramp(t, 0.8, 1.3)).curls[0], ...POSES.open.curls.slice(1)] as unknown as HandPose['curls'], thumb: blendPose(POSES.open, POSES.pinchShut, ramp(t, 0.8, 1.3)).thumb }, place(0, -0.8, { turn: [-6, 40, 0] }))]),
    'picking something up': film(3, (t) => [poseHand(blendPose(POSES.pinchWide, POSES.pinchShut, ramp(t, 1, 1.5)), place(0, -0.4 - ramp(t, 0.9, 1.6) * 1.4, { turn: [-6, 66, -4] }))]),
    'a quick pinch': film(3, (t) => [poseHand(blendPose(POSES.pinchWide, POSES.pinchShut, ramp(t, 1, 1.12)), place(0, -0.6, { turn: [-6, 66, -4] }))]),
    'a finger gun lowered': film(3, (t) => [poseHand(POSES.pinchWide, place(0, 0.2 - ramp(t, 1, 1.6) * 2, { turn: [-6, 66, -4] }))]),
    'one hand drawing circles while the other is down': film(4, (t) => [poseHand(POSES.twoFingers, place(Math.cos(t * 5) * 0.8, Math.sin(t * 5) * 0.8 - 0.8))]),
    'both hands circling while talking': film(4, (t) => [1, -1].map((side) => poseHand(POSES.open, place(side * 1.4 + Math.cos(t * 5) * 0.6, Math.sin(t * 5) * 0.6 - 0.9, { isMirrored: side === 1 })))),
    'hands up without moving away': film(4, (t) => [1, -1].map((side) => poseHand(POSES.open, place(side * 1.2, -0.9 + Math.sin(t * 4) * 0.1, { isMirrored: side === 1, scale: 1 + Math.sin(t * 3) * 0.03 })))),
    'one palm pulled back': film(4, (t) => [poseHand(POSES.open, place(0, -0.9, { scale: 1.1 - ramp(t, 1, 2) * 0.45 }))]),
  };
  test.each(Object.keys(cases))('%s does nothing', (name) => {
    expect(names(cases[name])).toEqual([]);
    expect(names(cases[name], { sensitivity: 1 }).filter((id) => id !== 'dust')).toEqual([]);
  });

  test.each(['wave', 'sixseven', 'snapping', 'alt', 'snapping-blur', 'alt-blur'])('real footage of %s starts none of the movie gestures', (clip) => {
    const { frames, fps } = loadHands(clip);
    expect(names(frames, { fps, sensitivity: 1 }).filter((id) => id !== 'dust')).toEqual([]);
  });
});

test('an hour of two restless hands, always up and changing pose, rarely starts anything', () => {
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Not the closed pinch: a random open one followed by it is Ant-Man's gesture, not a mistake.
  const poses: readonly HandPose[] = Object.entries(POSES).flatMap(([name, pose]) => (name === 'pinchShut' ? [] : [pose]));
  /** A hand that keeps drifting from one random pose, place and angle to another. */
  const wanderer = (side: 1 | -1) => {
    const next = () => ({
      pose: poses[Math.floor(random() * poses.length)], x: side * 1.3 + (random() - 0.5) * 1.8, y: -1 + (random() - 0.5) * 2, scale: 0.75 + random() * 0.5,
      turn: [(random() - 0.5) * 50, (random() - 0.5) * 80, (random() - 0.5) * 80], seconds: 0.2 + random() * 1.2, rest: random() * 1.5,
    });
    let [from, to, since] = [next(), next(), 0];
    return (time: number): Hand => {
      if (time - since > to.seconds + to.rest) [from, to, since] = [to, next(), time];
      const t = ramp(time - since, 0, to.seconds) ** 2 * (3 - 2 * ramp(time - since, 0, to.seconds));
      const mix = (a: number, b: number): number => a + (b - a) * t;
      return poseHand(blendPose(from.pose, to.pose, t), {
        x: mix(from.x, to.x), y: mix(from.y, to.y), scale: mix(from.scale, to.scale), isMirrored: side === 1,
        turn: [mix(from.turn[0], to.turn[0]), mix(from.turn[1], to.turn[1]), mix(from.turn[2], to.turn[2])],
      });
    };
  };
  const [left, right] = [wanderer(-1), wanderer(1)];
  const found = names(film(3600, (time) => [left(time), right(time)])).filter((id) => id !== 'dust');
  console.log(`random hour: ${JSON.stringify(Object.fromEntries(MOVIE_GESTURES.map((id) => [id, found.filter((one) => one === id).length])))}`);
  expect(found.length).toBeLessThanOrEqual(15);
}, 60_000);
