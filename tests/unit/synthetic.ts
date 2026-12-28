import { handJoints, type HandPose, type Placement } from '../../src/shared/hand-model';
import type { Hand } from '../../src/shared/protocol';
import { GUIDE_HEIGHT, guideAt } from '../../src/shared/guides';
import type { GuideId } from '../../src/shared/spells';

export const ASPECT = 16 / 9;
const PALM_METRES = 0.09;

/** What a perfect tracker would report for these joints. */
export function toHand(joints: readonly (readonly [number, number, number])[]): Hand {
  const [wrist, , , , , , , , , middle] = joints;
  const scale = PALM_METRES / Math.hypot(middle[0] - wrist[0], middle[1] - wrist[1], middle[2] - wrist[2]);
  const image = Float32Array.from(joints.flatMap(([x, y]) => [0.5 + x / (GUIDE_HEIGHT * ASPECT), 0.5 - y / GUIDE_HEIGHT]));
  return { x: image[0], y: image[1], image, points: Float32Array.from(joints.flatMap(([x, y, z]) => [x * scale, -y * scale, -z * scale])) };
}

export const poseHand = (pose: HandPose, placement: Placement): Hand => toHand(handJoints(pose, placement));

/** The popup's guide for this gesture, as frames of hands. */
export function guideFrames(id: GuideId, seconds: number, { fps = 30, speed = 1 } = {}): Hand[][] {
  return Array.from({ length: Math.round((seconds / speed) * fps) }, (_, i) => guideAt(id, (i / fps) * speed).hands.map(toHand));
}
