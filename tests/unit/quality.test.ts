import { expect, test } from 'vitest';
import { Quality } from '../../src/page/quality';

const GAP = 33;
/** Plays an effect of `count` frames that arrive `gap` milliseconds apart. */
const play = (quality: Quality, count: number, gap: number, isGpuBehind = false): void => {
  quality.begin();
  for (let i = 0; i < count; i++) quality.frame(i * gap, GAP, isGpuBehind);
};

test('a machine that keeps up gets every detail', () => {
  const quality = new Quality(8);
  play(quality, 200, GAP);
  expect(quality.level).toEqual({ maxHeight: 720, detail: 1 });
});

test('late frames lower the detail within half a second, and it stays low', () => {
  const quality = new Quality(8);
  play(quality, 6, GAP * 2);
  expect(quality.level.maxHeight).toBe(540);
  play(quality, 100, GAP);
  expect(quality.level.maxHeight).toBe(540);
});

test('a graphics chip that falls behind reaches the lightest level and stops there', () => {
  const quality = new Quality(8);
  play(quality, 200, GAP, true);
  expect(quality.level).toEqual({ maxHeight: 288, detail: 0.25 });
});

test('few cores start lighter, and one long pause is not held against anyone', () => {
  const quality = new Quality(4);
  expect(quality.level.maxHeight).toBe(540);
  play(quality, 10, 5000);
  expect(quality.level.maxHeight).toBe(540);
});
