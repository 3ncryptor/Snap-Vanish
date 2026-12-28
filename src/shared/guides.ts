import { blendPose, handJoints, POSES, type Placement, type Vec3 } from './hand-model';
import type { GuideId } from './spells';

/** One moment of a gesture guide. The picture is `GUIDE_HEIGHT` palms tall, with 0,0 in the middle. */
export interface GuideFrame {
  readonly hands: readonly (readonly Vec3[])[];
  /** Which of the gesture's steps is being shown. */
  readonly step: number;
  /** What the gesture sets off, for the light around it. `amount` runs from 0 to 1. */
  readonly light: { readonly x: number; readonly y: number; readonly amount: number; readonly angle: number };
  /** How visible the hands are, so the loop can start over gently. */
  readonly fade: number;
}

export const GUIDE_HEIGHT = 4.4;
/** Seconds each guide takes before it starts over. */
export const GUIDE_SECONDS: Readonly<Record<GuideId, number>> = { dust: 2.6, portal: 5, floo: 3.4, hedge: 4, shrink: 3.6, fly: 5, shield: 5, butterflies: 3.6, whip: 3.2 };
export const PORTAL_CIRCLE = { x: 1.15, y: 0.62, radius: 0.82, start: 1.2, turnSeconds: 1.25, turns: 2 } as const;

/** 0 before `from`, 1 after `to`, easing in between. */
const ease = (time: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const at = (x: number, y: number, turn: Placement['turn'], isMirrored = false, scale = 1): Placement => ({ x, y, scale, turn, isMirrored });
const NO_LIGHT = { x: 0, y: 0, amount: 0, angle: 0 } as const;

function dust(time: number): Omit<GuideFrame, 'fade'> {
  const [press, snap] = [ease(time, 0.15, 0.6), ease(time, 1.3, 1.4)];
  const pose = blendPose(blendPose(POSES.snapDone, POSES.snapReady, press), POSES.snapDone, snap);
  const hand = handJoints(pose, at(-0.35, -1.15, [-12, 58, -6]));
  return { hands: [hand], step: time < 1.25 ? 0 : 1, light: { x: hand[12][0], y: hand[12][1], amount: snap * (1 - ease(time, 1.5, 2.2)), angle: 0 } };
}

function portal(time: number): Omit<GuideFrame, 'fade'> {
  const { x, y, radius, start, turnSeconds, turns } = PORTAL_CIRCLE;
  const still = handJoints(POSES.open, at(-1.75, -1.25, [-4, 14, 8]));
  const turned = Math.min(turns, Math.max(0, (time - start) / turnSeconds));
  const angle = Math.PI / 2 + turned * Math.PI * 2;
  const place = at(0, 0, [-14, -12, -10], true);
  const [tipX, tipY] = handJoints(POSES.twoFingers, place)[8];
  const drawing = handJoints(POSES.twoFingers, { ...place, x: x + Math.cos(angle) * radius - tipX, y: y + Math.sin(angle) * radius - tipY });
  return { hands: [still, drawing], step: time < 0.7 ? 0 : time < start ? 1 : 2, light: { x, y, amount: Math.min(1, turned), angle } };
}

function floo(time: number): Omit<GuideFrame, 'fade'> {
  const [thrown, opened] = [ease(time, 1.6, 1.92), ease(time, 1.7, 1.95)];
  const lift = Math.sin(ease(time, 1.35, 1.62) * Math.PI) * 0.16;
  const place = at(0, mix(0.1, -1.5, thrown) + lift, [mix(-8, -30, thrown), mix(18, 6, thrown), 0]);
  const hand = handJoints(blendPose(blendPose(POSES.open, POSES.fist, ease(time, 0.35, 0.7)), POSES.open, opened), place);
  return { hands: [hand], step: time < 1.4 ? 0 : 1, light: { x: 0, y: -1.7, amount: ease(time, 1.8, 2.1) * (1 - ease(time, 2.6, 3.2)), angle: 0 } };
}

function hedge(time: number): Omit<GuideFrame, 'fade'> {
  const away = ease(time, 0.9, 3);
  const scale = mix(1.1, 0.66, away);
  const palm = (side: 1 | -1): readonly Vec3[] => handJoints(POSES.open, at(mix(1.25, 0.85, away) * side, mix(-1.15, -0.55, away), [-4, side * -8, side * -5], side === 1, scale));
  return { hands: [palm(-1), palm(1)], step: time < 0.9 ? 0 : 1, light: { ...NO_LIGHT, amount: away } };
}

function shrink(time: number): Omit<GuideFrame, 'fade'> {
  const shut = ease(time, 1.2, 2.1);
  const hand = handJoints(blendPose(blendPose(POSES.open, POSES.pinchWide, ease(time, 0.2, 0.55)), POSES.pinchShut, shut), at(-0.55, -0.75, [-6, 66, -4]));
  const [x, y] = [(hand[4][0] + hand[8][0]) / 2, (hand[4][1] + hand[8][1]) / 2];
  return { hands: [hand], step: time < 1.15 ? 0 : time < 2.1 ? 1 : 2, light: { x, y, amount: shut * (1 - ease(time, 2.8, 3.4)), angle: 0 } };
}

/** Both hands spread like wings, then leaning one way and the other. */
function fly(time: number): Omit<GuideFrame, 'fade'> {
  const lean = Math.sin(ease(time, 1.5, 2.6) * Math.PI) * 0.42 - Math.sin(ease(time, 2.6, 3.7) * Math.PI) * 0.42;
  const down = ease(time, 4.1, 4.6) * 3;
  const wing = (side: 1 | -1): readonly Vec3[] => handJoints(POSES.open, at(side * 1.35, side * lean * 1.35 - 0.1 - down, [-6, side * -10, side * -(80 - lean * side * 24)], side === 1, 0.95));
  return { hands: [wing(-1), wing(1)], step: time < 1.5 ? 0 : time < 4 ? 1 : 2, light: { x: 0, y: 0, amount: ease(time, 0.5, 1.2) * (1 - ease(time, 4, 4.6)), angle: lean } };
}

const SHIELD_CIRCLE = { x: 0, y: 0.35, radius: 0.8, start: 0.6, turnSeconds: 1.5 } as const;

function shield(time: number): Omit<GuideFrame, 'fade'> {
  const { x, y, radius, start, turnSeconds } = SHIELD_CIRCLE;
  const turned = Math.min(1.1, Math.max(0, (time - start) / turnSeconds));
  const angle = Math.PI / 2 + turned * Math.PI * 2;
  const turn: Placement['turn'] = [-14, -8, -6];
  const [tipX, tipY] = handJoints(POSES.twoFingers, at(0, 0, turn))[8];
  const opened = ease(time, 2.3, 2.6);
  const wander = Math.sin(ease(time, 2.8, 4.2) * Math.PI * 2) * 0.5;
  const from = { x: x + Math.cos(angle) * radius - tipX, y: y + Math.sin(angle) * radius - tipY };
  const place = { x: mix(from.x, wander, opened), y: mix(from.y, -0.75, opened) };
  const hand = handJoints(blendPose(blendPose(POSES.twoFingers, POSES.open, opened), POSES.fist, ease(time, 4.35, 4.55)), at(place.x, place.y, turn));
  const amount = Math.min(1, turned) * (1 - ease(time, 4.5, 4.8));
  return { hands: [hand], step: time < 0.6 ? 0 : time < 2.7 ? 1 : 2, light: { x: mix(x, place.x, opened), y: mix(y, place.y + 0.55, opened), amount, angle } };
}

function butterflies(time: number): Omit<GuideFrame, 'fade'> {
  const opened = ease(time, 1.5, 1.75);
  const hand = handJoints(blendPose(blendPose(POSES.open, POSES.fist, ease(time, 0.25, 0.55)), POSES.open, opened), at(0, -0.85, [-8, 14, 0]));
  return { hands: [hand], step: time < 1.45 ? 0 : 1, light: { x: 0, y: 0.1, amount: opened * (1 - ease(time, 3, 3.5)), angle: Math.max(0, time - 1.5) } };
}

function whip(time: number): Omit<GuideFrame, 'fade'> {
  const swing = Math.sin(Math.max(0, time - 0.5) * 3.6);
  const lift = Math.cos(Math.max(0, time - 0.5) * 7.2) * 0.25;
  const hand = handJoints(POSES.twoFingers, at(swing * 1.05, -1 + lift, [-12, 0, swing * -16]));
  return { hands: [hand], step: time < 0.5 ? 0 : 1, light: { x: hand[8][0], y: hand[8][1], amount: ease(time, 0.5, 0.9), angle: Math.sign(Math.cos(Math.max(0, time - 0.5) * 3.6)) } };
}

const GUIDES: Readonly<Record<GuideId, (time: number) => Omit<GuideFrame, 'fade'>>> = { dust, portal, floo, hedge, shrink, fly, shield, butterflies, whip };

/** The guide for one gesture at `time` seconds. It loops. */
export function guideAt(id: GuideId, time: number): GuideFrame {
  const length = GUIDE_SECONDS[id];
  const now = time % length;
  return { ...GUIDES[id](now), fade: ease(now, 0, 0.2) * (1 - ease(now, length - 0.2, length)) };
}

