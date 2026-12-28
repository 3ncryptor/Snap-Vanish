import type { Hand } from '../../shared/protocol';
import { gap, shapeOf, type HandShape } from './hand-shape';

const HISTORY_MS = 3600;
/** Fast hands blur and are lost for a moment. Wait this long before giving up on one. */
const MAX_LOST_MS = 400;
/** How far a hand can get between two looks, in palms, with a little more for every lost moment. */
const MAX_STEP = 1.6;
const EXTRA_STEP_PER_MS = 0.012;

export interface HandTrack {
  readonly id: number;
  /** Oldest first. Never empty. */
  readonly shapes: readonly HandShape[];
}

export const latest = ({ shapes }: HandTrack): HandShape => shapes[shapes.length - 1];

/** Follows each hand from frame to frame, so that gestures can look back at what it did. */
export class HandTracks {
  private tracks: readonly HandTrack[] = [];
  private nextId = 0;

  /** Returns the hands seen in this frame, each with its history. */
  update(hands: readonly Hand[], time: number, aspect: number): readonly HandTrack[] {
    const shapes = hands.flatMap((hand) => shapeOf(hand, time, aspect) ?? []);
    const pairs = shapes
      .flatMap((shape) => this.tracks.map((track) => ({ shape, track, distance: this.distance(track, shape) })))
      .filter(({ distance }) => distance <= 1)
      .sort((a, b) => a.distance - b.distance);
    const matched = new Map<HandShape, HandTrack>();
    const claimed = new Set<HandTrack>();
    for (const { shape, track } of pairs) {
      if (matched.has(shape) || claimed.has(track)) continue;
      matched.set(shape, track);
      claimed.add(track);
    }
    const seen = shapes.map((shape): HandTrack => {
      const before = matched.get(shape);
      const history = (before?.shapes ?? []).filter((old) => time - old.time <= HISTORY_MS);
      return { id: before?.id ?? this.nextId++, shapes: [...history, shape] };
    });
    const waiting = this.tracks.filter((track) => !claimed.has(track) && time - latest(track).time <= MAX_LOST_MS);
    this.tracks = [...seen, ...waiting];
    return seen;
  }

  reset(): void {
    this.tracks = [];
  }

  /** 1 is the furthest this hand could have moved since it was last seen. */
  private distance(track: HandTrack, shape: HandShape): number {
    const last = latest(track);
    const reach = Math.max(last.size, shape.size) * (MAX_STEP + EXTRA_STEP_PER_MS * (shape.time - last.time));
    return gap(last.palm, shape.palm) / reach;
  }
}
