/**
 * Keeps effects light enough for the machine they run on. An effect starts at a sensible size, and
 * steps down as soon as frames come late. What was learned is kept for the rest of the meeting.
 */
export interface QualityLevel {
  /** Height the movie effects are drawn at, before they are scaled up to the camera's size. */
  readonly maxHeight: number;
  /** Share of the sparks, embers and dust grains to draw. */
  readonly detail: number;
}

const LEVELS: readonly QualityLevel[] = [
  { maxHeight: 720, detail: 1 },
  { maxHeight: 540, detail: 0.7 },
  { maxHeight: 400, detail: 0.45 },
  { maxHeight: 288, detail: 0.25 },
];
const FEW_CORES = 4;
const WINDOW = 10;
const MAX_LATE = 4;
/** A gap this many times the usual one means that a frame was skipped. */
const LATE = 1.6;
/** Ignore pauses that are too long to be about drawing, such as a camera restarting. */
const PAUSE_MS = 1000;

export class Quality {
  private index: number;
  private late: readonly boolean[] = [];
  private lastFrame = -Infinity;

  constructor(cores: number) {
    this.index = cores <= FEW_CORES ? 1 : 0;
  }

  /** For machines that are known to be slow. */
  useLightest(): void {
    this.index = LEVELS.length - 1;
  }

  get level(): QualityLevel {
    return LEVELS[this.index];
  }

  /** Call when an effect starts. */
  begin(): void {
    this.late = [];
    this.lastFrame = -Infinity;
  }

  /**
   * Call for every frame of an effect. `time` is when the camera took it, `usualGap` the time between
   * frames before the effect, and `isGpuBehind` whether the last picture is still being drawn.
   */
  frame(time: number, usualGap: number, isGpuBehind: boolean): void {
    const gap = time - this.lastFrame;
    this.lastFrame = time;
    if (gap > PAUSE_MS) return;
    this.late = [...this.late, isGpuBehind || gap > usualGap * LATE].slice(-WINDOW);
    if (this.late.filter(Boolean).length < MAX_LATE) return;
    this.index = Math.min(LEVELS.length - 1, this.index + 1);
    this.late = [];
  }
}
