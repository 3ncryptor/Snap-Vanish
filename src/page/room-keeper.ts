import type { MaskResult } from '../shared/protocol';
import type { EngineClient } from './engine-client';
import type { Renderer } from './renderer';

const LEARN_EVERY_MS = 350;
const LEARN_RATE = 0.3;
/** Each look adds this much certainty, so a spot counts as room only after three looks. */
const LEARN_CONFIDENCE = 0.34;
const FIRST_FILL_AFTER_LOOKS = 4;
const REFILL_EVERY_MS = 12_000;
const REFILL_CHANGE = 0.015;
const MOVED_DIFFERENCE = 0.11;
const MOVED_LOOKS = 2;

/** Picks out the 0/1 "known" map from an exported plate, and its average brightness. */
function describe(rgba: Uint8Array): { known: Uint8Array; light: number } {
  const known = new Uint8Array(rgba.length / 4);
  let light = 0;
  let count = 0;
  for (let i = 0; i < known.length; i++) {
    if (rgba[i * 4 + 3] < 128) continue;
    known[i] = 1;
    count += 1;
    light += rgba[i * 4 + 1];
  }
  return { known, light: count ? light / count / 255 : 0 };
}

function changedShare(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) return 1;
  let changed = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changed += 1;
  return changed / a.length;
}

/** Learns what the room behind the user looks like, and has AI paint the parts never seen. */
export class RoomKeeper {
  private isBusy = false;
  private isFilling = false;
  private nextLook = 0;
  private nextFill = 0;
  private looks = 0;
  private movedLooks = 0;
  /** Goes up when the camera moves, so a painting of the old view is thrown away. */
  private view = 0;
  private lastFill: { known: Uint8Array; light: number } | undefined;

  constructor(
    private readonly engine: EngineClient,
    private readonly renderer: Renderer,
    private readonly segment: (frame: VideoFrame) => Promise<MaskResult>,
    private readonly isWatching: () => boolean,
    private readonly onReady: () => void,
  ) {}

  look(frame: VideoFrame, now: number): void {
    if (this.isBusy || now < this.nextLook) return;
    this.isBusy = true;
    this.nextLook = now + LEARN_EVERY_MS;
    const copy = frame.clone();
    this.study(copy, now)
      .catch((error) => console.warn('[Snap Vanish] Could not study the room', error))
      .finally(() => {
        copy.close();
        this.isBusy = false;
      });
  }

  private async study(frame: VideoFrame, now: number): Promise<void> {
    const mask = await this.segment(frame);
    if (!this.isWatching()) return; // the user vanished meanwhile
    const { renderer } = this;
    this.movedLooks = renderer.compare(frame, mask) > MOVED_DIFFERENCE ? this.movedLooks + 1 : 0;
    if (this.movedLooks >= MOVED_LOOKS) {
      renderer.forgetPlate();
      this.view += 1;
      this.movedLooks = 0;
      this.looks = 0;
      this.lastFill = undefined;
    }
    renderer.learn(frame, mask, { rate: LEARN_RATE, confidence: LEARN_CONFIDENCE });
    this.looks += 1;
    if (this.looks >= FIRST_FILL_AFTER_LOOKS && !this.isFilling && (!this.lastFill || now >= this.nextFill)) void this.refill(now);
  }

  private async refill(now: number): Promise<void> {
    const plate = this.renderer.exportPlate();
    const summary = describe(plate.rgba);
    this.nextFill = now + REFILL_EVERY_MS;
    const { lastFill } = this;
    if (lastFill && changedShare(lastFill.known, summary.known) < REFILL_CHANGE && Math.abs(lastFill.light - summary.light) < 0.03) return;
    this.isFilling = true;
    const { view } = this;
    try {
      const filled = await this.engine.call('fill', plate, [plate.rgba.buffer]);
      if (!this.isWatching() || view !== this.view) return; // never change the room while it is on show
      this.renderer.setFill(filled);
      this.lastFill = summary;
      this.onReady();
    } catch (error) {
      console.warn('[Snap Vanish] Could not paint the hidden part of the room', error);
    } finally {
      this.isFilling = false;
    }
  }
}
