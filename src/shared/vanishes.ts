/** The ways to vanish, in the order the popup shows them. */
export const VANISH_IDS = ['dust', 'portal', 'floo', 'hedge', 'shrink'] as const;
export type VanishId = (typeof VANISH_IDS)[number];

export interface Vanish {
  readonly id: VanishId;
  /** Whose move it is. */
  readonly who: string;
  readonly what: string;
  /** The gesture in one line. */
  readonly how: string;
  readonly steps: readonly string[];
}

export const VANISHES: Readonly<Record<VanishId, Vanish>> = {
  dust: {
    id: 'dust', who: 'Thanos', what: 'Snap to dust', how: 'Snap your fingers.',
    steps: ['Press your thumb and middle finger together', 'Snap'],
  },
  portal: {
    id: 'portal', who: 'Doctor Strange', what: 'Sling ring portal', how: 'Hand up, draw a circle with the other.',
    steps: ['Hold one hand up and keep it still', 'Point two fingers of the other hand', 'Draw a big circle until the sparks close'],
  },
  floo: {
    id: 'floo', who: 'Harry Potter', what: 'Floo powder', how: 'Raise a fist, then throw the powder down.',
    steps: ['Grab a handful of powder and hold up your fist', 'Throw it down hard and open your hand'],
  },
  hedge: {
    id: 'hedge', who: 'Homer Simpson', what: 'Into the hedge', how: 'Show both palms and slowly back away.',
    steps: ['Hold up both palms', 'Slowly lean back, hands still up'],
  },
  shrink: {
    id: 'shrink', who: 'Ant-Man', what: 'Suit shrink', how: 'Show a size with two fingers, pinch it shut.',
    steps: ['Hold thumb and finger apart, others folded', 'Slowly pinch them shut', 'Hold them closed for a moment'],
  },
};
