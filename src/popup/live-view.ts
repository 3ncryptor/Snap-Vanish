const EVERY_MS = 66;
/** With no picture for this long, show the empty room again. */
const STALE_MS = 1500;
const RETRY_MS = 300;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Shows what the meeting sees, one picture at a time, for as long as the popup is open. */
export class LiveView {
  private readonly context: CanvasRenderingContext2D;
  private lastPicture = -Infinity;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly ask: () => Promise<string | undefined>) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is not available');
    this.context = context;
  }

  async run(): Promise<never> {
    for (;;) {
      const started = performance.now();
      const isShown = await Promise.race([this.next(), wait(STALE_MS).then(() => false)]).catch(() => false);
      const now = performance.now();
      if (isShown) this.lastPicture = now;
      this.canvas.classList.toggle('is-live', now - this.lastPicture < STALE_MS);
      await wait(isShown ? Math.max(0, EVERY_MS - (now - started)) : RETRY_MS);
    }
  }

  private async next(): Promise<boolean> {
    const source = await this.ask();
    if (!source) return false;
    const picture = new Image();
    picture.src = source;
    await picture.decode();
    const { canvas, context } = this;
    if (canvas.width !== picture.naturalWidth || canvas.height !== picture.naturalHeight) {
      canvas.width = picture.naturalWidth;
      canvas.height = picture.naturalHeight;
    }
    context.drawImage(picture, 0, 0);
    return true;
  }
}
