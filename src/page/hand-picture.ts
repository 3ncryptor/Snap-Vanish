/** Prepares camera frames for the hand tracker, which loses hands in dim light long before people do. */
const WIDTH = 640;
const TARGET_LIGHT = 110;
const MAX_GAIN = 5;
/** Below this the picture is bright enough to send as it is. */
const MIN_GAIN = 1.4;
const MEASURE_EVERY_MS = 500;
const METER = { width: 32, height: 18 } as const;

/** How much to brighten a picture with this average light (0 to 255). 1 means leave it alone. */
export function gainFor(light: number): number {
  const gain = Math.min(MAX_GAIN, TARGET_LIGHT / Math.max(1, light));
  return gain < MIN_GAIN ? 1 : gain;
}

export class HandPicture {
  private readonly meter = new OffscreenCanvas(METER.width, METER.height).getContext('2d', { willReadFrequently: true });
  private canvas: OffscreenCanvas | undefined;
  private gain = 1;
  private nextMeasure = 0;

  async take(frame: VideoFrame, now: number): Promise<ImageBitmap> {
    const width = Math.min(WIDTH, frame.displayWidth);
    const height = Math.round((width * frame.displayHeight) / frame.displayWidth);
    if (now >= this.nextMeasure) {
      this.nextMeasure = now + MEASURE_EVERY_MS;
      this.gain = gainFor(this.measure(frame));
    }
    if (this.gain === 1) return createImageBitmap(frame, { resizeWidth: width, resizeHeight: height, resizeQuality: 'low' });

    if (this.canvas?.width !== width || this.canvas.height !== height) this.canvas = new OffscreenCanvas(width, height);
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('Canvas is not available');
    // The blur keeps brightened sensor noise from looking like detail.
    context.filter = `blur(0.8px) brightness(${this.gain.toFixed(2)})`;
    context.drawImage(frame, 0, 0, width, height);
    return this.canvas.transferToImageBitmap();
  }

  private measure(frame: VideoFrame): number {
    if (!this.meter) return TARGET_LIGHT;
    this.meter.drawImage(frame, 0, 0, METER.width, METER.height);
    const { data } = this.meter.getImageData(0, 0, METER.width, METER.height);
    let light = 0;
    for (let i = 0; i < data.length; i += 4) light += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    return light / (data.length / 4);
  }
}
