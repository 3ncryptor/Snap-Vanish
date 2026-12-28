/**
 * Listens for the sharp click of a snap: a sudden high-frequency burst that dies away within a few
 * hundredths of a second. Speech rises more slowly and lasts longer.
 */
const BLOCK_SECONDS = 0.004;
const FLOOR_SECONDS = 0.35;
const MIN_LEVEL = 0.004;
const ONSET_RATIO = 6;
const DECAY_SECONDS = 0.07;
const DECAY_RATIO = 0.35;
const REARM_SECONDS = 0.12;

interface Burst {
  readonly age: number;
  readonly peak: number;
}

export class ClickDetector {
  private readonly blockSize: number;
  private floor = 0;
  private burst: Burst | undefined;
  private rearm = 0;
  private sum = 0;
  private count = 0;
  private x1 = 0;
  private x2 = 0;

  constructor(sampleRate: number) {
    this.blockSize = Math.max(8, Math.round(sampleRate * BLOCK_SECONDS));
  }

  /** Feeds audio samples. Returns true if a click was confirmed inside them. */
  push(samples: Float32Array): boolean {
    let clicked = false;
    for (const x of samples) {
      const high = (x - 2 * this.x1 + this.x2) / 4; // second difference: keeps the crisp high end
      this.x2 = this.x1;
      this.x1 = x;
      this.sum += high * high;
      if (++this.count < this.blockSize) continue;
      clicked = this.endBlock(Math.sqrt(this.sum / this.count)) || clicked;
      this.sum = 0;
      this.count = 0;
    }
    return clicked;
  }

  private endBlock(level: number): boolean {
    const blend = BLOCK_SECONDS / FLOOR_SECONDS;
    const isOnset = level > MIN_LEVEL && level > this.floor * ONSET_RATIO;
    this.rearm = Math.max(0, this.rearm - BLOCK_SECONDS);
    // Loud blocks raise the floor slowly, so a click does not hide the next one.
    this.floor += (Math.min(level, this.floor * ONSET_RATIO + MIN_LEVEL / 4) - this.floor) * blend;

    if (this.burst) {
      const burst = { age: this.burst.age + BLOCK_SECONDS, peak: Math.max(this.burst.peak, level) };
      this.burst = burst.age < DECAY_SECONDS ? burst : undefined;
      if (this.burst) return false;
      this.rearm = REARM_SECONDS;
      return level < burst.peak * DECAY_RATIO;
    }
    if (isOnset && this.rearm === 0) this.burst = { age: 0, peak: level };
    return false;
  }
}
