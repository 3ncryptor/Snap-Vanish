import { describe, expect, test } from 'vitest';
import { bleedEdges } from '../../src/engine/bleed';
import { removeInventions } from '../../src/engine/guard';
import { dropGhosts, packPersonMask } from '../../src/engine/mask';

test('unknown pixels take the colour of the room around them', () => {
  const width = 9;
  const rgba = new Uint8Array(width * width * 4);
  for (let i = 0; i < width * width; i++) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (x === 0 || y === 0 || x === width - 1 || y === width - 1) rgba.set([200, 100, 50, 255], i * 4);
  }
  const out = bleedEdges({ width, height: width, rgba });
  for (let i = 0; i < width * width; i++) expect([...out.subarray(i * 4, i * 4 + 3)]).toEqual([200, 100, 50]);
});

test('a picture with nothing known is returned unchanged', () => {
  const rgba = new Uint8Array(4 * 4 * 4);
  expect(bleedEdges({ width: 4, height: 4, rgba })).toEqual(rgba);
});

test('the person mask is inverted background, with a second copy grown outwards', () => {
  const [width, height] = [64, 8];
  const background = new Float32Array(width * height).fill(1);
  background[4 * width + 32] = 0;
  const packed = packPersonMask(background, new Float32Array(width * height).fill(1), width, height);
  const at = (x: number, y: number): number[] => [...packed.subarray((y * width + x) * 2, (y * width + x) * 2 + 2)];
  expect(at(32, 4)).toEqual([255, 255]);
  expect(at(34, 5)).toEqual([0, 255]);
  expect(at(40, 4)).toEqual([0, 0]);
});

test('a person only one model sees is dropped, and a confirmed one is kept', () => {
  const [width, height] = [100, 20];
  const inside = (i: number, from: number): boolean => i % width >= from && i % width < from + 20;
  const person = Uint8Array.from({ length: width * height }, (_, i) => (inside(i, 10) || inside(i, 70) ? 255 : 20));
  const vote = Float32Array.from({ length: width * height }, (_, i) => (inside(i, 10) ? 0.9 : 0.02));
  const out = dropGhosts(person, vote, width, height);
  expect([out[15], out[80], out[50]]).toEqual([255, 0, 0]);
});

describe('removeInventions', () => {
  const [width, height] = [160, 90];
  const inHole = (x: number, y: number): boolean => x > 50 && x < 110 && y > 30;
  const picture = (colour: (x: number, y: number) => number[]): Uint8Array<ArrayBuffer> => {
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) rgba.set([...colour(i % width, Math.floor(i / width)), 255], i * 4);
    return rgba;
  };
  const plateOf = (room: Uint8Array): Uint8Array<ArrayBuffer> => {
    const plate = Uint8Array.from(room);
    for (let i = 0; i < width * height; i++) if (inHole(i % width, Math.floor(i / width))) plate[i * 4 + 3] = 0;
    return plate;
  };
  const wall = (x: number): number[] => [70 + x / 4, 110 + x / 4, 150 + x / 4];
  const at = (rgba: Uint8Array, x: number, y: number): number[] => [...rgba.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)];

  test('replaces an invented object with wall', () => {
    const painted = picture((x, y) => (Math.hypot(x - 80, y - 65) < 9 ? [220, 190, 90] : wall(x)));
    const room = picture(wall);
    const out = removeInventions({ width, height, rgba: plateOf(room) }, room, painted);
    at(out, 80, 65).forEach((value, c) => expect(Math.abs(value - wall(80)[c])).toBeLessThan(12));
  });

  test('replaces an invented object in a room with furniture', () => {
    const room = picture((x, y) => (y > 70 ? [120, 80, 50] : wall(x)));
    const painted = picture((x, y) => (Math.hypot(x - 80, y - 50) < 9 ? [220, 190, 90] : y > 70 ? [120, 80, 50] : wall(x)));
    const out = removeInventions({ width, height, rgba: plateOf(room) }, room, painted);
    expect(at(out, 80, 50)[2]).toBeGreaterThan(120);
    expect(at(out, 80, 85)).toEqual([120, 80, 50]);
  });

  test('is not fooled by the same colour far away in the room', () => {
    const books = (x: number, y: number): boolean => x > 112 && x < 125 && y < 12;
    const room = picture((x, y) => (books(x, y) ? [220, 190, 90] : wall(x)));
    const painted = picture((x, y) => (books(x, y) || Math.hypot(x - 60, y - 78) < 7 ? [220, 190, 90] : wall(x)));
    const out = removeInventions({ width, height, rgba: plateOf(room) }, room, painted);
    expect(at(out, 60, 78)[0]).toBeLessThan(120);
  });

  test('keeps furniture whose colours continue from outside the hole', () => {
    const room = picture((x, y) => (y > 70 ? [120, 80, 50] : wall(x)));
    const out = removeInventions({ width, height, rgba: plateOf(room) }, room, room);
    for (const y of [40, 64, 69, 72, 76, 88]) {
      at(out, 80, y).forEach((value, c) => expect(Math.abs(value - at(room, 80, y)[c]), `row ${y}`).toBeLessThan(16));
    }
  });
});
