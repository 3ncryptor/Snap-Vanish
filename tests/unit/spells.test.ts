import { describe, expect, test } from 'vitest';
import { GestureReader } from '../../src/page/gestures/gesture-reader';
import { SpellBook, type Magic } from '../../src/page/spells/spell-book';
import { GUIDE_SECONDS } from '../../src/shared/guides';
import { blendPose, POSES, type Placement } from '../../src/shared/hand-model';
import type { Hand } from '../../src/shared/protocol';
import { SPELL_IDS, type SpellId } from '../../src/shared/spells';
import { loadHands, type Frames } from './fixtures';
import { ASPECT, guideFrames, poseHand } from './synthetic';

interface Seen {
  readonly time: number;
  readonly magic: Magic | undefined;
}

/** Plays hands to a spell book the way the controller does. Also returns any vanish that would have started. */
function play(frames: Frames, { fps = 30, tail = 60 } = {}): { seen: Seen[]; vanishes: string[] } {
  const [reader, book] = [new GestureReader(), new SpellBook()];
  const vanishes: string[] = [];
  const seen = [...frames, ...Array.from({ length: tail }, () => [])].map((hands, i): Seen => {
    const time = (i * 1000) / fps;
    const reading = reader.read(hands, time, { sensitivity: 0.6, isEnabled: () => true, aspect: ASPECT });
    if (reading.progress >= 1 && reading.id !== 'dust' && !book.isFlying && !(book.hasShield && reading.id === 'portal')) vanishes.push(reading.id);
    book.update(reader.hands, time, reading.id !== 'dust' && reading.progress >= 0.55);
    return { time, magic: book.casts(time) };
  });
  return { seen, vanishes };
}
const has = (id: SpellId, magic: Magic | undefined): boolean =>
  Boolean(magic && (id === 'fly' ? magic.flight : id === 'shield' ? magic.shields.length : id === 'butterflies' ? magic.bursts.length : magic.whips.length));
const cast = (seen: readonly Seen[]): SpellId[] => SPELL_IDS.filter((id) => seen.some(({ magic }) => has(id, magic)));
const place = (x: number, y: number, more: Partial<Placement> = {}): Placement => ({ x, y, scale: 1, turn: [0, 0, 0], isMirrored: false, ...more });
const film = (seconds: number, draw: (time: number) => Hand[]): Hand[][] => Array.from({ length: seconds * 30 }, (_, i) => draw(i / 30));
const ramp = (time: number, from: number, to: number): number => Math.min(1, Math.max(0, (time - from) / (to - from)));
const wings = (lean = 0, lift = 0): Hand[] => [-1, 1].map((side) => poseHand(POSES.open, place(side * 1.5, side * lean * 1.5 + lift, { isMirrored: side === 1, turn: [-6, side * -10, side * -80] })));

describe('each guide, seen by the real hand tracker', () => {
  for (const id of SPELL_IDS) {
    test.each(['plain', 'blur', 'mirror', 'far', 'dim', 'fast', 'slow'])(`${id}: %s`, (variant) => {
      const { seen, vanishes } = play(loadHands(`guides/${id}-${variant}`).frames);
      expect(cast(seen)).toContain(id);
      if (id !== 'fly') expect(cast(seen)).not.toContain('fly');
      expect(vanishes).toEqual([]);
    });
  }
});

describe('flying', () => {
  test('tilting the hands turns you, lifting them climbs', () => {
    const { seen } = play([...film(2, () => wings()), ...film(1.5, () => wings(0.35)), ...film(1.5, () => wings(0, 0.5))]);
    const at = (seconds: number) => seen[Math.round(seconds * 30)].magic?.flight;
    expect(Math.abs(at(1.9)?.bank ?? 1)).toBeLessThan(0.05);
    // The right hand of the picture is up, so you lean to the left.
    expect(at(3.4)?.bank).toBeLessThan(-0.25);
    expect(at(4.9)?.climb).toBeGreaterThan(0.25);
    expect(at(4.9)?.distance).toBeGreaterThan(3);
  });

  test('you land by yourself once the hands are down', () => {
    const { seen } = play(film(2, () => wings()), { tail: 90 });
    expect(seen[59].magic?.flight?.amount).toBe(1);
    expect(seen[seen.length - 1].magic).toBeUndefined();
  });

  test('losing the hands for half a second does not land you', () => {
    const { seen } = play([...film(2, () => wings()), ...film(0.5, () => []), ...film(1, () => wings())]);
    expect(seen.slice(60, 105).every(({ magic }) => magic?.flight?.amount === 1)).toBe(true);
  });
});

describe('the shield', () => {
  test('follows the hand, and a fist drops it', () => {
    const { frames } = loadHands('guides/shield-plain');
    const { seen } = play(frames);
    const strengths = seen.map(({ magic }) => magic?.shields[0]?.strength ?? 0);
    expect(Math.max(...strengths)).toBe(1);
    expect(strengths[strengths.length - 1]).toBe(0);
  });

  test('a circle with the other hand held up opens a portal and no shield', () => {
    const { seen, vanishes } = play(guideFrames('portal', GUIDE_SECONDS.portal));
    expect(vanishes).toContain('portal');
    expect(cast(seen.slice(0, seen.findIndex((_, i) => play(guideFrames('portal', GUIDE_SECONDS.portal).slice(0, i + 1), { tail: 0 }).vanishes.length > 0)))).not.toContain('shield');
  }, 30_000);
});

describe('things people do in meetings', () => {
  const cases: Record<string, Hand[][]> = {
    'a raised hand': film(4, (t) => [poseHand(POSES.open, place(0, -2.4 + ramp(t, 0.3, 0.8) * 2 - ramp(t, 2.5, 3) * 2))]),
    'waving with both hands': film(4, (t) => [1, -1].map((side) => poseHand(POSES.open, place(side * 1.4 + Math.sin(t * 9) * 0.4, -0.8, { isMirrored: side === 1, turn: [0, 0, Math.sin(t * 9) * 20] })))),
    'both palms up': film(4, () => [1, -1].map((side) => poseHand(POSES.open, place(side * 1.2, -0.9, { isMirrored: side === 1 })))),
    'a thumbs-up': film(3, () => [poseHand(POSES.thumbUp, place(0, -0.4, { turn: [-8, 24, 72] }))]),
    'a peace sign held still': film(2, () => [poseHand({ ...POSES.twoFingers, spread: 1 }, place(0, -0.8))]),
    'a fist that is thrown down and opens': film(3, (t) => [poseHand(blendPose(POSES.fist, POSES.open, ramp(t, 1.55, 1.75)), place(0, 0.1 - ramp(t, 1.4, 1.7) * 1.7))]),
  };
  test.each(Object.keys(cases))('%s casts nothing', (name) => {
    expect(cast(play(cases[name]).seen)).toEqual([]);
  });

  test.each(['wave', 'sixseven', 'snapping', 'alt'])('real footage of %s never makes anyone fly or raises a shield', (clip) => {
    const { frames, fps } = loadHands(clip);
    const found = cast(play(frames, { fps }).seen);
    expect(found).not.toContain('fly');
    expect(found).not.toContain('shield');
  });
});
