import type { SnapReading } from './snap-detector';

/**
 * Combines the seen snap with the heard click. A click on its own never counts. With a click, a hint of
 * a snap is enough. Without one, the camera has to be sure.
 */
export interface ConfirmOptions {
  /** 0 (strict) to 1 (loose). */
  readonly sensitivity: number;
}

const CLICK_BEFORE_MS = 350;
const CLICK_AFTER_MS = 350;

const mix = (strict: number, loose: number, sensitivity: number): number => strict + (loose - strict) * sensitivity;
/** Scores needed at the strict and loose ends. Recorded waving and talking hands never have a clear score at all. */
const hintNeeded = (sensitivity: number): number => mix(1, 0.45, sensitivity);
const clearNeeded = (sensitivity: number): number => mix(1.8, 0.8, sensitivity);

export class SnapConfirmer {
  private lastClick = -Infinity;
  private hintAt = -Infinity;

  /** Returns true if this click completes a snap. */
  click(time: number): boolean {
    this.lastClick = time;
    return this.settle(time - this.hintAt <= CLICK_AFTER_MS);
  }

  /** Returns true if this movement completes a snap. */
  seen({ clear, hint }: SnapReading, time: number, { sensitivity }: ConfirmOptions): boolean {
    const isHint = hint >= hintNeeded(sensitivity);
    if (isHint) this.hintAt = time;
    const wasHeard = time - this.lastClick <= CLICK_BEFORE_MS;
    return this.settle(clear >= clearNeeded(sensitivity) || (isHint && wasHeard));
  }

  private settle(isConfirmed: boolean): boolean {
    if (isConfirmed) {
      this.lastClick = -Infinity;
      this.hintAt = -Infinity;
    }
    return isConfirmed;
  }
}
