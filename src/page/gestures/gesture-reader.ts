import type { Hand } from '../../shared/protocol';
import type { VanishId } from '../../shared/vanishes';
import { FlooGesture } from './floo-gesture';
import { NOTHING, type GestureDetector, type GestureReading } from './gesture';
import { HandTracks, type HandTrack } from './hand-tracks';
import { HedgeGesture } from './hedge-gesture';
import { PortalGesture } from './portal-gesture';
import { ShrinkGesture } from './shrink-gesture';
import { SnapConfirmer } from './snap-confirm';
import { SnapDetector } from './snap-detector';

export interface ReadOptions {
  readonly sensitivity: number;
  readonly isEnabled: (id: VanishId) => boolean;
  /** The picture's width divided by its height. */
  readonly aspect: number;
}

export interface Reading extends GestureReading {
  readonly id: VanishId;
}

const SLOW_GESTURES: readonly (readonly [Exclude<VanishId, 'dust'>, GestureDetector])[] = [
  ['portal', new PortalGesture()], ['floo', new FlooGesture()], ['hedge', new HedgeGesture()], ['shrink', new ShrinkGesture()],
];
/** From here on, another gesture is under way and a finger moving inside it is not a snap. */
const UNDER_WAY = 0.35;
const NO_SNAP_AFTER_MS = 500;

/** Watches for all five gestures at once and reports the one that is furthest along. */
export class GestureReader {
  private readonly tracks = new HandTracks();
  private readonly snaps = new SnapDetector();
  private readonly confirmer = new SnapConfirmer();
  private busyAt = -Infinity;
  private seen: readonly HandTrack[] = [];

  /** The hands in the newest frame, with their histories. */
  get hands(): readonly HandTrack[] {
    return this.seen;
  }

  /** Returns true if this sound completes a snap. */
  click(time: number, { isEnabled }: ReadOptions): boolean {
    return isEnabled('dust') && this.confirmer.click(time) && !this.isBusy(time);
  }

  read(hands: readonly Hand[], time: number, { sensitivity, isEnabled, aspect }: ReadOptions): Reading {
    const seen = this.tracks.update(hands, time, aspect);
    this.seen = seen;
    const snap = this.snaps.update(hands, time);
    const best = SLOW_GESTURES
      .filter(([id]) => isEnabled(id))
      .map(([id, detector]): Reading => ({ id, ...detector.read(seen, time, sensitivity) }))
      .reduce((a, b) => (b.progress > a.progress ? b : a), { id: 'portal', ...NOTHING } as Reading);
    if (best.progress >= UNDER_WAY) this.busyAt = time;
    if (best.progress >= 1) return best;
    const isSnap = this.confirmer.seen(snap, time, { sensitivity }) && isEnabled('dust') && !this.isBusy(time);
    if (isSnap) return { id: 'dust', progress: 1 };
    return best.progress > 0 ? best : { id: 'dust', progress: this.snaps.isPrimed ? 0.5 : 0 };
  }

  reset(): void {
    this.tracks.reset();
    this.seen = [];
    this.snaps.reset();
    this.busyAt = -Infinity;
  }

  private isBusy(time: number): boolean {
    return time - this.busyAt <= NO_SNAP_AFTER_MS;
  }
}
