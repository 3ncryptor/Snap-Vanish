import type { HandTrack } from './hand-tracks';

/** Where a gesture was made: shares of the picture height, from the top left. */
export interface GestureSpot {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface GestureReading {
  /** 0 (nothing) to 1 (done). */
  readonly progress: number;
  readonly spot?: GestureSpot;
  /** Newest points of what the finger is drawing, with their times. */
  readonly path?: readonly { readonly x: number; readonly y: number; readonly time: number }[];
}

export interface GestureDetector {
  /** `hands` are the hands seen now. `sensitivity` runs from 0 (strict) to 1 (loose). */
  read(hands: readonly HandTrack[], time: number, sensitivity: number): GestureReading;
}

export const NOTHING: GestureReading = { progress: 0 };
export const byStrictness = (strict: number, loose: number, sensitivity: number): number => strict + (loose - strict) * sensitivity;
