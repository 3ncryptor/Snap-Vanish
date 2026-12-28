/**
 * A simple hand skeleton. The popup draws it to show each gesture, and the tests feed it to the
 * gesture detectors. Lengths are in palms (wrist to middle knuckle). In the hand's own space the
 * fingers point along +y, the palm faces +z and the thumb is on the +x side.
 */
export type Vec3 = readonly [number, number, number];
type Three = readonly [number, number, number];

export interface HandPose {
  /** How far each joint of a finger bends towards the palm, in degrees: index, middle, ring, little. */
  readonly curls: readonly [Three, Three, Three, Three];
  /** 0 (fingers together) to 1 (spread wide). */
  readonly spread: number;
  /** The direction of each of the three thumb bones. */
  readonly thumb: readonly [Vec3, Vec3, Vec3];
}

export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Turns in degrees: nod, turn, roll. */
  readonly turn: Three;
  /** Mirrors the hand, so the thumb is on the other side. */
  readonly isMirrored: boolean;
}

const KNUCKLES: readonly Vec3[] = [[0.27, 0.95, 0], [0.03, 1, 0], [-0.19, 0.94, 0], [-0.38, 0.81, 0]];
const BONES: readonly Three[] = [[0.48, 0.28, 0.22], [0.54, 0.32, 0.23], [0.49, 0.3, 0.22], [0.37, 0.21, 0.19]];
const SPREADS = [0.2, 0.02, -0.17, -0.38] as const;
const THUMB_BASE: Vec3 = [0.24, 0.22, 0.08];
const THUMB_BONES: Three = [0.42, 0.35, 0.28];

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix3 = (a: Three, b: Three, t: number): Three => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const unit = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

export const STRAIGHT: Three = [6, 8, 5];
export const CURLED: Three = [84, 100, 58];
const THUMB_OUT: HandPose['thumb'] = [[0.75, 0.6, 0.25], [0.66, 0.74, 0.12], [0.55, 0.83, 0.05]];
const THUMB_ACROSS: HandPose['thumb'] = [[0.3, 0.62, 0.72], [-0.25, 0.72, 0.65], [-0.85, 0.35, 0.25]];

export const POSES = {
  open: { curls: [STRAIGHT, STRAIGHT, STRAIGHT, STRAIGHT], spread: 0.9, thumb: THUMB_OUT },
  twoFingers: { curls: [STRAIGHT, STRAIGHT, CURLED, CURLED], spread: 0.15, thumb: THUMB_ACROSS },
  fist: { curls: [CURLED, CURLED, CURLED, CURLED], spread: 0, thumb: THUMB_ACROSS },
  thumbUp: { curls: [CURLED, CURLED, CURLED, CURLED], spread: 0, thumb: [[0.82, 0.55, 0.1], [0.9, 0.42, 0], [0.93, 0.36, -0.06]] },
  pinchWide: { curls: [[14, 16, 10], CURLED, CURLED, CURLED], spread: 0, thumb: [[0.55, 0.32, 0.77], [0.42, 0.42, 0.8], [0.32, 0.5, 0.8]] },
  pinchShut: { curls: [[52, 48, 34], CURLED, CURLED, CURLED], spread: 0, thumb: [[0.12, 0.66, 0.74], [0.02, 0.73, 0.68], [0.0, 0.76, 0.65]] },
  snapReady: { curls: [[35, 45, 25], [60, 60, 30], CURLED, CURLED], spread: 0, thumb: [[-0.05, 0.66, 0.75], [-0.25, 0.66, 0.71], [-0.33, 0.62, 0.71]] },
  snapDone: { curls: [[30, 35, 20], CURLED, CURLED, CURLED], spread: 0, thumb: [[0.4, 0.75, 0.52], [0.25, 0.85, 0.46], [0.15, 0.9, 0.4]] },
} as const satisfies Record<string, HandPose>;

export function blendPose(a: HandPose, b: HandPose, t: number): HandPose {
  return {
    curls: a.curls.map((curl, i) => mix3(curl, b.curls[i], t)) as unknown as HandPose['curls'],
    spread: mix(a.spread, b.spread, t),
    thumb: a.thumb.map((bone, i) => unit(mix3(bone, b.thumb[i], t))) as unknown as HandPose['thumb'],
  };
}

function place([x, y, z]: Vec3, { scale, turn, isMirrored, x: left, y: up }: Placement): Vec3 {
  const [nod, side, roll] = turn.map(radians);
  const mirrored = isMirrored ? -x : x;
  const [y1, z1] = [y * Math.cos(nod) - z * Math.sin(nod), y * Math.sin(nod) + z * Math.cos(nod)];
  const [x2, z2] = [mirrored * Math.cos(side) + z1 * Math.sin(side), -mirrored * Math.sin(side) + z1 * Math.cos(side)];
  const [x3, y3] = [x2 * Math.cos(roll) - y1 * Math.sin(roll), x2 * Math.sin(roll) + y1 * Math.cos(roll)];
  return [x3 * scale + left, y3 * scale + up, z2 * scale];
}

/** The 21 joints in the order the hand tracker uses, with y up and z towards the viewer. */
export function handJoints({ curls, spread, thumb }: HandPose, placement: Placement): readonly Vec3[] {
  const joints: Vec3[] = [[0, 0, 0], THUMB_BASE];
  let at = THUMB_BASE;
  for (const [i, bone] of thumb.entries()) joints.push((at = add(at, unit(bone), THUMB_BONES[i])));
  for (const [finger, knuckle] of KNUCKLES.entries()) {
    const sideways = SPREADS[finger] * spread;
    let bend = 0;
    let joint = knuckle;
    joints.push(joint);
    for (const [i, length] of BONES[finger].entries()) {
      bend += radians(curls[finger][i]);
      joint = add(joint, [Math.sin(sideways) * Math.cos(bend), Math.cos(sideways) * Math.cos(bend), Math.sin(bend)], length);
      joints.push(joint);
    }
  }
  return joints.map((point) => place(point, placement));
}
