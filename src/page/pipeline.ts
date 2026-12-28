import type { FillImage, Hand, MaskResult } from '../shared/protocol';
import type { Settings } from '../shared/settings';
import type { GestureReading } from './gestures/gesture';
import type { EngineClient } from './engine-client';
import { HandPicture } from './hand-picture';
import { nativeTrack } from './natives';
import { Quality } from './quality';
import { Renderer, type DrawRequest } from './renderer';
import { RoomKeeper } from './room-keeper';
import type { Session } from './session';
import type { Magic } from './spells/spell-book';
import { presentAsCamera, type CameraSource } from './tracks';

/** The model works at 256x256 and returns a mask as large as its input, so more would only cost time. */
const SEGMENT_WIDTH = 320;
/** With no hand in view, look less often to save power. A raised hand is still seen well before it snaps. */
const IDLE_HANDS_EVERY_MS = 90;
const HAND_GONE_AFTER_MS = 1500;
/** When finding the person takes longer than this, effects go on with the last outline while the next is found. */
const SLOW_MASK_MS = 28;
/** In flight the hands move all the time, and an old outline shows bits of the room around them. So it waits longer. */
const SLOW_FLIGHT_MASK_MS = 70;
const DEFAULT_GAP_MS = 33;
const PREVIEW_WIDTH = 960;
const PREVIEW_QUALITY = 0.82;

/** Doctor Strange's spells, played while the user is still here. */
export interface CastMagic {
  readonly magic: Magic;
  /** Only for the popup, while practising. */
  readonly isPrivate: boolean;
}

/** Sparks behind the finger of someone drawing a portal. */
export interface SparkTrail {
  readonly path: NonNullable<GestureReading['path']>;
  readonly strength: number;
  /** Only for the popup, while practising. */
  readonly isPrivate: boolean;
}

export interface PipelineHost {
  readonly engine: EngineClient;
  readonly session: Session;
  /** Plays an effect in the popup only. The meeting keeps getting the camera. */
  readonly rehearsal: Session;
  settings(): Settings;
  /** Off means the camera passes through untouched and no AI runs. */
  readonly isOn: boolean;
  /** A gesture may be under way, so hand tracking goes before everything else. */
  readonly isGestureLikely: boolean;
  readonly trail: SparkTrail | undefined;
  readonly cast: CastMagic | undefined;
  /** The empty room as last shown, for a camera that starts while the user is gone. */
  sharedRoom(): FillImage | undefined;
  onHands(pipeline: Pipeline, hands: readonly Hand[], time: number, aspect: number): void;
  onChange(): void;
}

async function toJpeg(frame: VideoFrame): Promise<Uint8Array<ArrayBuffer>> {
  const picture = await shrink(frame, PREVIEW_WIDTH);
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  canvas.getContext('bitmaprenderer')?.transferFromImageBitmap(picture);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: PREVIEW_QUALITY });
  return new Uint8Array(await blob.arrayBuffer());
}

async function shrink(frame: VideoFrame, maxWidth: number): Promise<ImageBitmap> {
  const width = Math.min(maxWidth, frame.displayWidth);
  const height = Math.round((width * frame.displayHeight) / frame.displayWidth);
  return createImageBitmap(frame, { resizeWidth: width, resizeHeight: height, resizeQuality: 'low' });
}

/** Takes a real camera track and produces the one the meeting site gets. */
export class Pipeline implements CameraSource {
  readonly output: MediaStreamTrack;
  private readonly copies = new Set<MediaStreamTrack>();
  private readonly writer: WritableStreamDefaultWriter<VideoFrame>;
  private renderer: Renderer | undefined;
  private room: RoomKeeper | undefined;
  private readonly handPicture = new HandPicture();
  private isFindingHands = false;
  private lastLook = -Infinity;
  private lastHand = -Infinity;
  private isStopped = false;
  private onPreview: ((jpeg: Uint8Array<ArrayBuffer>) => void) | undefined;
  /** The vanish or return that is set up in the renderer. */
  private drawnRun: number | undefined;
  /** The rehearsal whose dust is set up. A new one can start before the last has ended. */
  private rehearsedRun: number | undefined;
  private isRehearsing = false;
  /** A flight is set up in the renderer. */
  private isAloft = false;
  private lastMask: MaskResult | undefined;
  private maskMs = 0;
  private isSegmenting = false;
  private readonly quality = new Quality(navigator.hardwareConcurrency);
  private lastTimestamp = 0;
  /** Usual time between camera frames while nothing is playing. */
  private frameGap = DEFAULT_GAP_MS;

  constructor(readonly track: MediaStreamTrack, private readonly host: PipelineHost) {
    const generator = new MediaStreamTrackGenerator({ kind: 'video' });
    this.writer = generator.writable.getWriter();
    this.output = generator;
    this.output.contentHint = track.contentHint;
    presentAsCamera(this.output, this);
    void this.run();
  }

  get isLive(): boolean {
    return !this.isStopped;
  }

  get isRoomReady(): boolean {
    return Boolean(this.renderer?.isRoomReady && !this.renderer.isLost);
  }

  copyRoom(): FillImage | undefined {
    return this.isRoomReady ? this.renderer?.copyRoom() : undefined;
  }

  /** Hands over a picture of the next frame the meeting gets. */
  preview(onPreview: (jpeg: Uint8Array<ArrayBuffer>) => void): void {
    this.onPreview = onPreview;
  }

  retain(copy: MediaStreamTrack): void {
    this.copies.add(copy);
    copy.addEventListener('ended', () => this.release(copy));
  }

  release(copy: MediaStreamTrack): void {
    this.copies.delete(copy);
    if (this.copies.size === 0) this.stop();
  }

  private stop(): void {
    if (this.isStopped) return;
    this.isStopped = true;
    nativeTrack.stop.call(this.track);
    this.writer.close().catch(() => undefined); // already closed if the site stopped the track
    this.renderer?.dispose();
    this.host.onChange();
  }

  private async run(): Promise<void> {
    const reader = new MediaStreamTrackProcessor({ track: this.track as MediaStreamVideoTrack, maxBufferSize: 1 }).readable.getReader();
    try {
      while (!this.isStopped) {
        const { value: frame, done } = await reader.read();
        if (done) break;
        const result = await this.process(frame);
        if (result !== frame) frame.close();
        if (result) this.sharePreview(result);
        if (result) await this.send(result);
      }
    } catch (error) {
      if (!this.isStopped) console.error('[Snap Vanish] Camera stopped', error);
    } finally {
      this.stop();
    }
  }

  private sharePreview(frame: VideoFrame): void {
    const { onPreview } = this;
    if (!onPreview || this.isRehearsing) return;
    this.onPreview = undefined;
    const copy = frame.clone();
    if (this.host.session.phase === 'present' && (this.isRehearsalPlaying || this.host.trail?.isPrivate || this.host.cast?.isPrivate)) {
      this.isRehearsing = true;
      this.rehearse(copy)
        .catch((error) => console.warn('[Snap Vanish] No rehearsal picture', error))
        .then(async (picture) => {
          onPreview(await toJpeg(picture ?? copy));
          picture?.close();
        })
        .catch((error) => console.warn('[Snap Vanish] No preview', error))
        .finally(() => {
          copy.close();
          this.isRehearsing = false;
        });
      return;
    }
    toJpeg(copy)
      .then(onPreview)
      .catch((error) => console.warn('[Snap Vanish] No preview', error))
      .finally(() => copy.close());
  }

  private async send(frame: VideoFrame): Promise<void> {
    try {
      await this.writer.write(frame);
    } catch {
      frame.close();
      this.stop();
    }
  }

  /** Returns the frame to show, or undefined to leave the last one up. */
  private async process(frame: VideoFrame): Promise<VideoFrame | undefined> {
    const { session, engine } = this.host;
    if (!this.host.isOn) return frame;
    if (session.phase === 'present') {
      this.learnPace(frame);
      this.drawnRun = undefined;
      if (engine.state === 'ready') {
        this.findHands(frame);
        if (!this.host.isGestureLikely) this.study(frame);
      }
      const { trail, cast } = this.host;
      if (trail && !trail.isPrivate) return this.drawTrail(frame, trail) ?? frame;
      if (cast && !cast.isPrivate) return this.enchant(frame, cast.magic);
      this.isAloft = false;
      return frame;
    }
    try {
      return await this.disguise(frame);
    } catch (error) {
      // While the user is meant to be gone, a frozen picture is better than showing them.
      console.error('[Snap Vanish] Could not draw this frame', error);
      return undefined;
    }
  }

  private get isRehearsalPlaying(): boolean {
    return this.host.rehearsal.phase !== 'present';
  }

  private drawTrail(frame: VideoFrame, { path, strength }: SparkTrail): VideoFrame | undefined {
    if (!this.renderer || this.renderer.isLost) return undefined;
    try {
      return this.renderer.renderTrail(frame, path, strength, this.host.settings().movies.portal, frame.timestamp);
    } catch (error) {
      console.warn('[Snap Vanish] Could not draw the sparks', error);
      return undefined;
    }
  }

  /** The frame with magic in it, the frame itself if that fails, or undefined to leave the last one up. */
  private async enchant(frame: VideoFrame, magic: Magic): Promise<VideoFrame | undefined> {
    if (magic.flight && this.isAloft && this.renderer?.isBehind) {
      this.quality.frame(frame.timestamp / 1000, this.frameGap, true);
      return undefined;
    }
    const drawn = await this.drawMagic(frame, magic, true);
    // A vanish can start while the outline is being found. Never show the camera after that.
    return this.host.session.phase === 'present' ? drawn ?? frame : undefined;
  }

  private async drawMagic(frame: VideoFrame, magic: Magic, isPaced: boolean): Promise<VideoFrame | undefined> {
    try {
      const flight = this.isRoomReady ? magic.flight : undefined;
      const mask = flight && ((await this.outline(frame, SLOW_FLIGHT_MASK_MS)) ?? this.lastMask);
      const { renderer } = this;
      if (!renderer || renderer.isLost) return undefined;
      if (mask && !this.isAloft) {
        renderer.beginFlight(mask);
        this.quality.begin();
      }
      this.isAloft = Boolean(mask);
      if (mask && isPaced) this.quality.frame(frame.timestamp / 1000, this.frameGap, false);
      return renderer.renderMagic(frame, mask, { ...magic, flight }, this.host.settings().movies.portal, frame.timestamp);
    } catch (error) {
      console.warn('[Snap Vanish] Could not draw the magic', error);
      return undefined;
    }
  }

  private async disguise(frame: VideoFrame): Promise<VideoFrame | undefined> {
    const { session } = this.host;
    const renderer = this.openRenderer(frame);
    if (!renderer.isRoomReady) {
      const shared = this.host.sharedRoom();
      if (!shared) throw new Error('No picture of the room yet');
      renderer.adoptRoom(shared);
    }
    if (session.phase === 'vanished') {
      this.drawnRun = undefined;
      this.findHands(frame);
      if (renderer.isBehind) return undefined;
      return this.emptyRoom(renderer, session, frame.timestamp);
    }
    // Work that piles up on a slow machine can stop the camera. Skipping a frame only leaves the last picture up.
    if (this.drawnRun === session.run && renderer.isBehind) {
      this.quality.frame(frame.timestamp / 1000, this.frameGap, true);
      return undefined;
    }
    const fresh = await this.outline(frame);
    const mask = fresh ?? this.lastMask;
    // The phase can move on while we wait for the mask.
    const { phase, progress, run, plan } = this.host.session;
    if (phase === 'present') return frame.clone();
    if (phase === 'vanished' || !mask) return renderer.renderRoom(frame.timestamp);
    const request: DrawRequest = { plan, progress, isReturning: phase === 'returning', timing: this.host.session.timing, settings: this.host.settings() };
    if (this.drawnRun !== run) {
      this.drawnRun = run;
      this.quality.begin();
      renderer.begin(frame, mask, request, mask === fresh);
    }
    this.quality.frame(frame.timestamp / 1000, this.frameGap, false);
    return renderer.render(frame, mask, request, frame.timestamp);
  }

  private emptyRoom(renderer: Renderer, { plan, timing }: Session, timestamp: number): VideoFrame {
    return renderer.renderAftermath({ plan, timing, settings: this.host.settings() }, timestamp) ?? renderer.renderRoom(timestamp);
  }

  /** Draws a frame of the rehearsal. It is only ever turned into a popup picture, never sent to the meeting. */
  private async rehearse(frame: VideoFrame): Promise<VideoFrame | undefined> {
    const { host } = this;
    const { trail, cast } = host;
    if (trail && !this.isRehearsalPlaying) return this.drawTrail(frame, trail);
    if (cast && !this.isRehearsalPlaying) return this.drawMagic(frame, cast.magic, false);
    const mask = await this.segment(frame);
    const { renderer } = this;
    const { phase, progress, run, plan } = host.rehearsal;
    if (!renderer?.isRoomReady || renderer.isLost || phase === 'present' || host.session.phase !== 'present') {
      this.rehearsedRun = undefined;
      return undefined;
    }
    if (phase === 'vanished') {
      this.rehearsedRun = undefined;
      return this.emptyRoom(renderer, host.rehearsal, frame.timestamp);
    }
    const request: DrawRequest = { plan, progress, isReturning: phase === 'returning', timing: host.rehearsal.timing, settings: host.settings() };
    if (this.rehearsedRun !== run) {
      this.rehearsedRun = run;
      renderer.begin(frame, mask, request, true);
    }
    return renderer.render(frame, mask, request, frame.timestamp);
  }

  private openRenderer(frame: VideoFrame): Renderer {
    if (!this.renderer || this.renderer.isLost) {
      const renderer = new Renderer(frame.displayWidth, frame.displayHeight, this.quality);
      this.renderer = renderer;
      this.room = new RoomKeeper(
        this.host.engine,
        renderer,
        (picture) => this.segment(picture),
        () => this.host.session.phase === 'present' && !renderer.isLost && !this.isStopped,
        () => this.host.onChange(),
      );
    }
    return this.renderer;
  }

  private study(frame: VideoFrame): void {
    try {
      this.openRenderer(frame).prepareNext();
      this.room?.look(frame, performance.now());
    } catch (error) {
      console.warn('[Snap Vanish] Could not study the room', error);
    }
  }

  private async segment(frame: VideoFrame): Promise<MaskResult> {
    const bitmap = await shrink(frame, SEGMENT_WIDTH);
    const started = performance.now();
    this.isSegmenting = true;
    try {
      const mask = await this.host.engine.call('segment', { bitmap }, [bitmap]);
      this.maskMs = this.maskMs * 0.7 + (performance.now() - started) * 0.3;
      this.lastMask = mask;
      return mask;
    } finally {
      this.isSegmenting = false;
    }
  }

  private learnPace(frame: VideoFrame): void {
    const time = frame.timestamp / 1000;
    const gap = time - this.lastTimestamp;
    this.lastTimestamp = time;
    if (gap > 0 && gap < 250) this.frameGap = this.frameGap * 0.95 + gap * 0.05;
  }

  /** The person in this frame, or undefined to go on with the last outline. */
  private async outline(frame: VideoFrame, patience = SLOW_MASK_MS): Promise<MaskResult | undefined> {
    if (this.maskMs > patience && this.lastMask) {
      if (!this.isSegmenting) {
        const copy = frame.clone();
        this.segment(copy).catch(() => undefined).finally(() => copy.close());
      }
      return undefined;
    }
    return this.segment(frame).catch(() => undefined);
  }

  private findHands(frame: VideoFrame): void {
    if (this.isFindingHands || this.host.engine.state !== 'ready') return;
    const time = performance.now();
    if (time - this.lastHand > HAND_GONE_AFTER_MS && time - this.lastLook < IDLE_HANDS_EVERY_MS) return;
    this.isFindingHands = true;
    this.lastLook = time;
    const copy = frame.clone();
    const aspect = frame.displayWidth / frame.displayHeight;
    this.handPicture.take(copy, time)
      .finally(() => copy.close())
      .then((bitmap) => this.host.engine.call('hands', { bitmap }, [bitmap]))
      .then(({ hands }) => {
        if (hands.length > 0) this.lastHand = time;
        this.host.onHands(this, hands, time, aspect);
      })
      .catch((error) => console.warn('[Snap Vanish] Hand tracking skipped a frame', error))
      .finally(() => {
        this.isFindingHands = false;
      });
  }
}
