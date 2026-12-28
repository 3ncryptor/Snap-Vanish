import type { Phase } from '../shared/status';
import type { VanishPlan } from './plan';

/** Whether the user is here, gone, or in between. `progress` runs from 0 (here) to 1 (gone). */
export class Session {
  private current: Phase = 'present';
  private startedAt = 0;
  private durationMs = 1;
  private runs = 0;
  private currentPlan: VanishPlan = { id: 'dust' };

  constructor(
    private readonly now: () => number,
    private readonly onChange: (phase: Phase) => void,
  ) {}

  get phase(): Phase {
    this.settle();
    return this.current;
  }

  /** The vanish that is playing or was played last. */
  get plan(): VanishPlan {
    return this.currentPlan;
  }

  /** Different for every time the dust starts moving. */
  get run(): number {
    return this.runs;
  }

  get progress(): number {
    const phase = this.phase;
    if (phase === 'present') return 0;
    if (phase === 'vanished') return 1;
    const done = (this.now() - this.startedAt) / this.durationMs;
    return phase === 'vanishing' ? done : 1 - done;
  }

  /** Seconds since the last vanish or return began, and how long it takes. */
  get timing(): { readonly elapsed: number; readonly seconds: number } {
    return { elapsed: (this.now() - this.startedAt) / 1000, seconds: this.durationMs / 1000 };
  }

  /** Starts leaving or coming back. Does nothing while the dust is already moving. */
  toggle(durationSeconds: number, plan: VanishPlan = this.currentPlan): void {
    const phase = this.phase;
    if (phase === 'vanishing' || phase === 'returning') return;
    this.runs += 1;
    this.currentPlan = plan;
    this.startedAt = this.now();
    this.durationMs = Math.max(1, durationSeconds * 1000);
    this.set(phase === 'present' ? 'vanishing' : 'returning');
    // Frames normally move the session along. The timer covers a camera that stops part way.
    setTimeout(() => this.settle(), this.durationMs + 20);
  }

  /** Comes back at once, with no dust. */
  reset(): void {
    this.set('present');
  }

  private settle(): void {
    if (this.now() - this.startedAt < this.durationMs) return;
    if (this.current === 'vanishing') this.set('vanished');
    else if (this.current === 'returning') this.set('present');
  }

  private set(phase: Phase): void {
    if (phase === this.current) return;
    this.current = phase;
    this.onChange(phase);
  }
}
