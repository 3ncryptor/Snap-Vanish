import { expect, test } from 'vitest';
import { SnapConfirmer } from '../../src/page/gestures/snap-confirm';

const usual = { sensitivity: 0.6 };
const blurred = { clear: 0, hint: 0.9 };
const obvious = { clear: 1.6, hint: 1.8 };
const nothing = { clear: 0, hint: 0 };

test('a click alone never counts', () => {
  const confirmer = new SnapConfirmer();
  expect(confirmer.click(100)).toBe(false);
  expect(confirmer.seen(nothing, 120, { sensitivity: 1 })).toBe(false);
  expect(confirmer.click(500)).toBe(false);
});

test('a blurred snap counts with a click just before or just after it', () => {
  const before = new SnapConfirmer();
  before.click(1000);
  expect(before.seen(blurred, 1200, usual)).toBe(true);
  const after = new SnapConfirmer();
  expect(after.seen(blurred, 1000, usual)).toBe(false);
  expect(after.click(1150)).toBe(true);
});

test('a click too far from the movement does not count', () => {
  const confirmer = new SnapConfirmer();
  confirmer.click(0);
  expect(confirmer.seen(blurred, 2000, usual)).toBe(false);
  expect(confirmer.click(3000)).toBe(false);
});

test('an obvious snap counts without a sound, unless set to strict', () => {
  expect(new SnapConfirmer().seen(obvious, 0, usual)).toBe(true);
  expect(new SnapConfirmer().seen(obvious, 0, { sensitivity: 0 })).toBe(false);
});

test('one snap is only counted once', () => {
  const confirmer = new SnapConfirmer();
  confirmer.seen(blurred, 1000, usual);
  expect(confirmer.click(1050)).toBe(true);
  expect(confirmer.click(1100)).toBe(false);
});
