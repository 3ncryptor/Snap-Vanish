export interface Scene {
  /** File in public/, recorded from the extension as a meeting receives it. */
  readonly clip: string;
  readonly title: string;
  readonly note: string;
  /** First frame of the clip to show. */
  readonly from: number;
  readonly frames: number;
  readonly speed?: number;
}

export const VANISHES: readonly Scene[] = [
  { clip: 'dust.mp4', title: 'Thanos', note: 'Snap your fingers', from: 8, frames: 74, speed: 1.35 },
  { clip: 'portal.mp4', title: 'Doctor Strange', note: 'Draw a circle', from: 0, frames: 84, speed: 1.6 },
  { clip: 'floo.mp4', title: 'Harry Potter', note: 'Throw the powder', from: 10, frames: 66, speed: 1.6 },
  { clip: 'hedge.mp4', title: 'Homer Simpson', note: 'Palms up, lean back', from: 12, frames: 66, speed: 1.6 },
  { clip: 'shrink.mp4', title: 'Ant-Man', note: 'Pinch it shut', from: 8, frames: 56, speed: 1.4 },
];

export const SPELLS: readonly Scene[] = [
  { clip: 'fly.mp4', title: 'Fly', note: 'Arms out like wings', from: 6, frames: 66, speed: 1.6 },
  { clip: 'shield.mp4', title: 'Shield', note: 'Circle, then open your hand', from: 14, frames: 40, speed: 1.3 },
  { clip: 'butterflies.mp4', title: 'Butterflies', note: 'Open your fist', from: 10, frames: 40, speed: 1.3 },
];

export const lengthOf = (scenes: readonly Scene[]): number => scenes.reduce((sum, { frames }) => sum + frames, 0);
