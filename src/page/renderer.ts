import type { FillImage, MaskResult } from '../shared/protocol';
import type { DustLook } from '../shared/dust-look';
import type { MovieLook } from '../shared/movie-looks';
import { isSoftwareGraphics } from '../shared/graphics';
import type { Settings } from '../shared/settings';
import { SETTLE_SECONDS, SETTLES_AT } from './effects/floo';
import { MovieEffects } from './effects/movie-effects';
import type { GestureReading } from './gestures/gesture';
import type { VanishPlan } from './plan';
import { BUTTERFLY_MS, type Magic } from './spells/spell-book';
import type { Quality } from './quality';
import { createTarget, createTexture, deleteTarget, Program, type Target, type UniformValue } from './gl';
import * as shaders from './shaders';

export interface DrawRequest {
  readonly plan: VanishPlan;
  /** 0 (here) to 1 (gone). */
  readonly progress: number;
  readonly isReturning: boolean;
  /** Seconds since this vanish or return began, and how long it takes in all. */
  readonly timing: { readonly elapsed: number; readonly seconds: number };
  readonly settings: Settings;
}

const COMPARE_WIDTH = 64;
const COMPARE_HEIGHT = 36;
const FILL_WIDTH = 512;
/** Dust grains per picture height, from fine powder to chunky. */
const FINEST_GRAINS = 360;
const COARSEST_GRAINS = 75;
const GRAIN_AMOUNT = 0.012;
/** Changes up to this size are light, larger ones are things. */
const LIGHT_CHANGE = 0.1;
const PERSON_THRESHOLD = 128;
/** Share of the picture that must be comparable before we trust the comparison. */
const MIN_COMPARABLE = 0.02;

/** The clock starts over before shaders lose track of small steps. */
const CLOCK_SECONDS = 600;
/** Where a vanish starts when it was not started by a gesture, in picture heights. */
const BUTTON_SPOT_SIZE = 0.05;

/** The default size gives about 260 grains per height. */
const grainsFor = (size: number): number => FINEST_GRAINS * (COARSEST_GRAINS / FINEST_GRAINS) ** size;

function toRgb(color: string): readonly [number, number, number] {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** Finds how far the person reaches along the wind, in the shader's units (picture height = 1). */
export function personExtent({ width, height, data }: MaskResult, wind: readonly [number, number], aspect: number): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 2] < PERSON_THRESHOLD) continue;
      const along = ((x + 0.5) / width) * aspect * wind[0] + (1 - (y + 0.5) / height) * wind[1];
      if (along < min) min = along;
      if (along > max) max = along;
    }
  }
  return max > min ? [min, max] : [0, 1];
}

/** Draws everything the meeting sees when the user is not simply sitting there. */
export class Renderer {
  private readonly canvas = new OffscreenCanvas(2, 2);
  private readonly gl: WebGL2RenderingContext;
  private readonly programs: Record<'learn' | 'copy' | 'exportPlate' | 'compare' | 'room' | 'emit' | 'scene' | 'dust', Program>;
  private readonly live: WebGLTexture;
  private readonly mask: WebGLTexture;
  private readonly fillImage: WebGLTexture;
  private readonly comparison: Target;
  private plate: Target;
  private spare: Target;
  private emitted: Target;
  private extent: [number, number] = [0, 1];
  private middle: [number, number] = [0, 0];
  /** The person: left, bottom, right, top. */
  private box: [number, number, number, number] = [0, 0, 1, 1];
  private readonly movies: MovieEffects;
  private seed = 0;
  private hasFill = false;

  private stageTarget: Target | undefined;
  private pending: WebGLSync | undefined;

  constructor(width: number, height: number, private readonly quality: Quality) {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindVertexArray(gl.createVertexArray());
    const pass = (fragment: string): Program => new Program(gl, shaders.QUAD_VERTEX, fragment);
    this.programs = {
      learn: pass(shaders.LEARN),
      copy: pass(shaders.COPY),
      exportPlate: pass(shaders.EXPORT_PLATE),
      compare: pass(shaders.COMPARE),
      room: pass(shaders.ROOM_ONLY),
      emit: pass(shaders.EMIT),
      scene: pass(shaders.SCENE),
      dust: new Program(gl, shaders.DUST_VERTEX, shaders.DUST_FRAGMENT),
    };
    const isSoftware = isSoftwareGraphics(gl);
    if (isSoftware) quality.useLightest();
    this.movies = new MovieEffects(gl, isSoftware);
    this.live = createTexture(gl);
    this.mask = createTexture(gl);
    this.fillImage = createTexture(gl);
    this.comparison = createTarget(gl, COMPARE_WIDTH, COMPARE_HEIGHT);
    this.canvas.width = width;
    this.canvas.height = height;
    this.plate = this.blank(width, height);
    this.spare = this.blank(width, height);
    this.emitted = this.blank(width, height);
  }

  get isLost(): boolean {
    return this.gl.isContextLost();
  }

  /** The graphics chip has not finished the last effect picture yet. */
  get isBehind(): boolean {
    const { gl, pending } = this;
    if (!pending) return false;
    if (gl.getSyncParameter(pending, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) return true;
    gl.deleteSync(pending);
    this.pending = undefined;
    return false;
  }

  get isRoomReady(): boolean {
    return this.hasFill;
  }

  /** Keeps the room when the camera changes resolution. */
  resize(width: number, height: number): void {
    const { gl, canvas } = this;
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    const plate = this.blank(width, height);
    this.draw(this.programs.copy, plate, { source: { texture: this.plate.texture } });
    for (const old of [this.plate, this.spare, this.emitted]) deleteTarget(gl, old);
    this.plate = plate;
    this.spare = this.blank(width, height);
    this.emitted = this.blank(width, height);
  }

  /** Adds the visible part of this frame to what we know of the room. */
  learn(frame: VideoFrame, mask: MaskResult, { rate, confidence }: { rate: number; confidence: number }): void {
    this.upload(frame, mask);
    this.updatePlate(rate, confidence, 1);
  }

  /** Average colour difference (0..1) between the visible room and the plate, or 0 if there is too little to compare. */
  compare(frame: VideoFrame, mask: MaskResult): number {
    this.upload(frame, mask);
    this.draw(this.programs.compare, this.comparison, { plate: this.plateTexture, live: { texture: this.live }, mask: { texture: this.mask } });
    const pixels = this.read(this.comparison);
    let total = 0;
    let valid = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      total += pixels[i] + pixels[i + 1] + pixels[i + 2];
      valid += pixels[i + 3];
    }
    return valid / 255 > COMPARE_WIDTH * COMPARE_HEIGHT * MIN_COMPARABLE ? total / 3 / valid : 0;
  }

  forgetPlate(): void {
    this.hasFill = false;
    this.clear(this.plate);
  }

  /** The known room at the size the fill model works on. Alpha is 0 where nothing is known. */
  exportPlate(): FillImage {
    const { gl, canvas } = this;
    const width = Math.min(FILL_WIDTH, canvas.width);
    const height = Math.max(1, Math.round((width * canvas.height) / canvas.width));
    const target = createTarget(gl, width, height);
    this.draw(this.programs.exportPlate, target, { plate: this.plateTexture });
    const rgba = this.read(target);
    deleteTarget(gl, target);
    return { width, height, rgba };
  }

  setFill({ width, height, rgba }: FillImage): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fillImage);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    this.hasFill = true;
  }

  /** Uses a finished picture of the room, for example from a camera that was just replaced. */
  adoptRoom(room: FillImage): void {
    this.forgetPlate();
    this.setFill(room);
  }

  /** The empty room in ordinary memory. A GPU picture would die with this renderer and crash whoever uses it next. */
  copyRoom(): FillImage {
    const { gl, canvas } = this;
    const { width, height } = canvas;
    this.drawRoom(0);
    const upsideDown = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, upsideDown);
    const rgba = new Uint8Array(upsideDown.length);
    const row = width * 4;
    for (let y = 0; y < height; y++) rgba.set(upsideDown.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    return { width, height, rgba };
  }

  /** Call while nothing is happening, so that a vanish does not have to wait for its effects. */
  prepareNext(): void {
    this.movies.prepareNext();
  }

  /** Call once with the first frame of each vanish or return. */
  begin(frame: VideoFrame, mask: MaskResult, { plan, isReturning, settings: { dust } }: DrawRequest, isMaskFresh: boolean): void {
    const { canvas } = this;
    const aspect = canvas.width / canvas.height;
    this.measure(mask);
    const [left, bottom, right, top] = this.box;
    this.middle = [(left + right) / 2, (bottom + top) / 2];
    this.extent = dust.start === 'centre' ? [0, Math.hypot(right - left, top - bottom) / 2] : personExtent(mask, this.sweep(dust), aspect);
    if (plan.id === 'dust') this.clear(this.emitted);
    if (isReturning || !isMaskFresh) return;
    // Match the plate to the light right now, so the switch from camera to plate is not visible. One frame's
    // mask can miss a blurred hand, so this never adds new places and never copies in a large change.
    this.upload(frame, mask);
    this.updatePlate(1, 0, LIGHT_CHANGE);
  }

  render(frame: VideoFrame, mask: MaskResult, request: DrawRequest, timestamp: number): VideoFrame {
    const { id, spot } = request.plan;
    this.upload(frame, mask);
    if (id === 'dust') {
      this.drawDust(request);
      this.markPending();
      return this.output(timestamp);
    }
    const [left, bottom, right] = this.box;
    const start = spot ? [spot.x, 1 - spot.y, spot.radius] : [(left + right) / 2, id === 'floo' ? bottom + 0.25 : 0.5, BUTTON_SPOT_SIZE];
    const look = request.settings.movies[id];
    this.movies.prepare(id);
    this.onStage(() => this.movies.draw(id, { ...this.stage(look), progress: request.progress, box: this.box, spot: start, elapsed: request.timing.elapsed, after: request.isReturning ? -1 : this.settling(request.timing) }, look));
    return this.output(timestamp);
  }

  /** The empty room while something of the vanish is still in the air, or undefined once it has settled. */
  renderAftermath({ plan, timing, settings }: Pick<DrawRequest, 'plan' | 'timing' | 'settings'>, timestamp: number): VideoFrame | undefined {
    const after = this.settling(timing);
    if (plan.id !== 'floo' || after > SETTLE_SECONDS) return undefined;
    const look = settings.movies.floo;
    this.onStage(() => this.movies.settle({ ...this.stage(look), progress: 1, box: this.box, spot: [0, 0, 0], elapsed: timing.elapsed, after }, look));
    return this.output(timestamp);
  }

  private settling({ elapsed, seconds }: DrawRequest['timing']): number {
    return elapsed - seconds * SETTLES_AT;
  }

  /** The camera picture with sparks where the finger has been. */
  renderTrail(frame: VideoFrame, path: NonNullable<GestureReading['path']>, strength: number, look: MovieLook, timestamp: number): VideoFrame {
    this.resize(frame.displayWidth, frame.displayHeight);
    this.uploadPicture(this.live, frame);
    this.movies.detail = this.quality.level.detail;
    this.bind(undefined);
    const stage = this.stage(look);
    this.movies.camera(stage);
    this.movies.trail(stage, { points: path.map(({ x, y, time }) => [x, 1 - y, this.clockAt(time)] as const), strength }, look);
    return this.output(timestamp);
  }

  /** The user, still here, with Doctor Strange's magic around them. Flying needs the outline of the person. */
  renderMagic(frame: VideoFrame, mask: MaskResult | undefined, { flight, shields, bursts, whips }: Magic, look: MovieLook, timestamp: number): VideoFrame {
    const place = ({ x, y, time }: { x: number; y: number; time: number }) => [x, 1 - y, this.clockAt(time)] as const;
    const scene = {
      flight: mask && flight, butterflySeconds: BUTTERFLY_MS / 1000,
      shields: shields.map(({ x, y, radius, strength }) => [x, 1 - y, radius, strength] as const),
      bursts: bursts.map(place), whips: whips.map((path) => path.map(place)),
    };
    if (mask && flight) {
      this.upload(frame, mask);
      this.movies.prepareView();
      this.onStage(() => this.movies.magic({ ...this.stage(look), box: this.box, progress: 0, spot: [0, 0, 0] }, scene, look));
      return this.output(timestamp);
    }
    this.resize(frame.displayWidth, frame.displayHeight);
    this.uploadPicture(this.live, frame);
    this.movies.detail = this.quality.level.detail;
    this.bind(undefined);
    this.movies.magic(this.stage(look), scene, look);
    this.markPending();
    return this.output(timestamp);
  }

  /** Call once when a flight starts, to find out where the person is. */
  beginFlight(mask: MaskResult): void {
    this.measure(mask);
  }

  private measure(mask: MaskResult): void {
    const aspect = this.canvas.width / this.canvas.height;
    const [[left, right], [bottom, top]] = [personExtent(mask, [1, 0], aspect), personExtent(mask, [0, 1], aspect)];
    this.box = [left, bottom, right, top];
  }

  private stage({ color }: MovieLook): Record<string, UniformValue> {
    return {
      ...this.room, live: { texture: this.live }, mask: { texture: this.mask },
      aspect: this.canvas.width / this.canvas.height, clock: this.clockAt(performance.now()), dye: toRgb(color),
    };
  }

  private clockAt(time: number): number {
    return (time / 1000) % CLOCK_SECONDS;
  }

  /** Draws at the size this machine can manage, then scales the result up to the camera's size. */
  private onStage(draw: () => void): void {
    const { gl, canvas } = this;
    const { maxHeight, detail } = this.quality.level;
    this.movies.detail = detail;
    if (canvas.height <= maxHeight) {
      this.bind(undefined);
      draw();
    } else {
      const width = Math.round((canvas.width * maxHeight) / canvas.height);
      if (this.stageTarget?.width !== width || this.stageTarget.height !== maxHeight) {
        if (this.stageTarget) deleteTarget(gl, this.stageTarget);
        this.stageTarget = createTarget(gl, width, maxHeight);
      }
      this.bind(this.stageTarget);
      draw();
      this.draw(this.programs.copy, undefined, { source: { texture: this.stageTarget.texture } });
    }
    this.markPending();
  }

  /** Lets us ask later whether everything drawn so far has been finished. */
  private markPending(): void {
    const { gl } = this;
    if (this.pending) gl.deleteSync(this.pending);
    this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? undefined;
    gl.flush();
  }

  private bind(target: Target | undefined): void {
    const { gl, canvas } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
    gl.viewport(0, 0, target?.width ?? canvas.width, target?.height ?? canvas.height);
  }

  private drawDust({ progress, isReturning, settings: { dust: look } }: DrawRequest): void {
    const { gl, canvas } = this;
    const { width, height } = canvas;
    const cell = Math.max(2, Math.round(height / (grainsFor(look.size) * Math.sqrt(this.quality.level.detail))));
    const grid = [Math.ceil(width / cell), Math.ceil(height / cell)] as const;
    const shared: Record<string, UniformValue> = {
      progress, cell, aspect: width / height, extent: this.extent, middle: this.middle, size: [width, height],
      wind: this.wind(look.direction), sweep: this.sweep(look),
      startMode: { int: look.start === 'centre' ? 1 : look.start === 'everywhere' ? 2 : 0 },
      force: look.force, swirling: look.swirl, glow: look.glow,
      dye: look.color === 'natural' ? [1, 0.92, 0.8] : toRgb(look.color), dyeAmount: look.color === 'natural' ? 0 : 1,
    };
    const inputs = { live: { texture: this.live }, mask: { texture: this.mask } };
    this.draw(this.programs.emit, this.emitted, { ...shared, ...inputs, returning: isReturning });
    this.draw(this.programs.scene, undefined, { ...shared, ...inputs, ...this.room });
    this.programs.dust.use({ ...shared, emitted: { texture: this.emitted.texture }, grid: { ints: grid } });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, grid[0] * grid[1]);
    gl.disable(gl.BLEND);
  }

  renderRoom(timestamp: number): VideoFrame {
    this.drawRoom(GRAIN_AMOUNT);
    return this.output(timestamp);
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private get plateTexture(): UniformValue {
    return { texture: this.plate.texture };
  }

  private get room(): Record<string, UniformValue> {
    return { plate: this.plateTexture, fillImage: { texture: this.fillImage } };
  }

  /** The side that crumbles first. */
  private sweep({ start, direction }: DustLook): [number, number] {
    if (start === 'top') return [0, 1];
    if (start === 'bottom') return [0, -1];
    return this.wind(direction);
  }

  private wind(direction: number): [number, number] {
    const angle = (direction * Math.PI) / 180;
    return [Math.cos(angle), Math.sin(angle)];
  }

  private drawRoom(grain: number): void {
    this.seed = (this.seed + 0.137) % 10;
    this.draw(this.programs.room, undefined, { ...this.room, seed: this.seed, grain });
  }

  private updatePlate(rate: number, confidence: number, tolerance: number): void {
    this.draw(this.programs.learn, this.spare, {
      plate: this.plateTexture, live: { texture: this.live }, mask: { texture: this.mask }, rate, confidence, tolerance,
    });
    [this.plate, this.spare] = [this.spare, this.plate];
  }

  private output(timestamp: number): VideoFrame {
    if (this.isLost) throw new Error('The graphics context was lost');
    return new VideoFrame(this.canvas, { timestamp, alpha: 'discard' });
  }

  private draw(program: Program, target: Target | undefined, uniforms: Readonly<Record<string, UniformValue>>): void {
    const { gl } = this;
    this.bind(target);
    program.use(uniforms);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private upload(frame: VideoFrame, mask: MaskResult): void {
    const { gl } = this;
    this.resize(frame.displayWidth, frame.displayHeight);
    this.uploadPicture(this.live, frame);
    gl.bindTexture(gl.TEXTURE_2D, this.mask);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, mask.width, mask.height, 0, gl.RG, gl.UNSIGNED_BYTE, mask.data);
  }

  private uploadPicture(texture: WebGLTexture, picture: VideoFrame): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  private read({ framebuffer, width, height }: Target): Uint8Array<ArrayBuffer> {
    const { gl } = this;
    const pixels = new Uint8Array(width * height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  }

  private blank(width: number, height: number): Target {
    const target = createTarget(this.gl, width, height);
    this.clear(target);
    return target;
  }

  private clear({ framebuffer }: Target): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
}
