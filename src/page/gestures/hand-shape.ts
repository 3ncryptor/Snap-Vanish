import type { Hand } from '../../shared/protocol';

/** What the gestures need to know about one hand in one frame. */
export interface HandShape {
  readonly time: number;
  /** Index fingertip and wrist in the picture. Lengths are shares of the picture height. */
  readonly tip: Spot;
  readonly wrist: Spot;
  /** Middle of the palm, which stays put when fingers move. */
  readonly palm: Spot;
  /** Length of the palm in the picture as if it faced the camera, so turning the hand does not change it. */
  readonly size: number;
  /** How straight each finger is: index, middle, ring, little. A fist is about 0.4, a flat hand 0.95 or more. */
  readonly straight: readonly [number, number, number, number];
  /** Distance between the tips of thumb and index finger, in palms. */
  readonly pinch: number;
  /** Distance from the thumb tip to the middle joint of the middle finger, in palms. Small when the thumb folds across a fist. */
  readonly thumbOut: number;
  /** From the wrist to the tip of the middle finger in the picture, in palms, with y down. */
  readonly aim: Spot;
  /** How far the fingers point up in the picture, in palms. */
  readonly rise: number;
}

export interface Spot {
  readonly x: number;
  readonly y: number;
}

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_JOINT = 10;
const MIDDLE_TIP = 12;
const KNUCKLES = [5, 9, 13, 17] as const;

type Point = readonly [number, number, number];
const between = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** `aspect` is the picture's width divided by its height. */
export function shapeOf({ points, image }: Hand, time: number, aspect: number): HandShape | undefined {
  const at = (i: number): Point => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
  const seen = (i: number): Spot => ({ x: image[i * 2] * aspect, y: image[i * 2 + 1] });
  const palm = between(at(WRIST), at(9));
  if (!(palm > 0)) return undefined;

  // Compare the picture with the tracker's 3D hand seen from the front: what is left is distance.
  let inPicture = 0;
  let inSpace = 0;
  for (const i of [5, 9, 13, 17]) {
    const [s, w] = [seen(i), seen(WRIST)];
    inPicture += (s.x - w.x) ** 2 + (s.y - w.y) ** 2;
    inSpace += (at(i)[0] - at(WRIST)[0]) ** 2 + (at(i)[1] - at(WRIST)[1]) ** 2;
  }
  const straightness = (k: number): number =>
    between(at(k), at(k + 3)) / (between(at(k), at(k + 1)) + between(at(k + 1), at(k + 2)) + between(at(k + 2), at(k + 3)) || 1);
  const size = palm * Math.sqrt(inPicture / (inSpace || 1));
  const [wrist, middle, end] = [seen(WRIST), seen(9), seen(MIDDLE_TIP)];
  return {
    time,
    tip: seen(INDEX_TIP),
    wrist,
    palm: { x: (wrist.x + middle.x) / 2, y: (wrist.y + middle.y) / 2 },
    size,
    straight: [straightness(KNUCKLES[0]), straightness(KNUCKLES[1]), straightness(KNUCKLES[2]), straightness(KNUCKLES[3])],
    pinch: between(at(THUMB_TIP), at(INDEX_TIP)) / palm,
    thumbOut: between(at(THUMB_TIP), at(MIDDLE_JOINT)) / palm,
    aim: { x: (end.x - wrist.x) / size, y: (end.y - wrist.y) / size },
    rise: (wrist.y - end.y) / size,
  };
}

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
export const openness = ({ straight }: HandShape): number => mean(straight);
export const isOpen = (hand: HandShape): boolean => openness(hand) >= 0.86 && Math.min(...hand.straight) >= 0.72;
export const isFist = (hand: HandShape): boolean => openness(hand) <= 0.66 && Math.max(...hand.straight.slice(1)) <= 0.8;
export const gap = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
