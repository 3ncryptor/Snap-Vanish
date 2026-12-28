import type { MovieId, MovieLook } from '../../shared/movie-looks';
import type { Flight } from '../spells/spell-book';
import { createTarget, Program, type Target, type UniformValue } from '../gl';
import { COPY, QUAD_VERTEX } from '../shaders';
import { EVEREST, VISTA_SIZE, VISTA_SLICES } from './everest';
import { FLOO_AFTER, FLOO_SCENE, POWDER_FRAGMENT, POWDER_VERTEX } from './floo';
import { HEDGE_SCENE } from './hedge';
import { PORTAL_SCENE, SPARK_FRAGMENT, SPARK_VERTEX, TRAIL_POINTS, TRAIL_SCENE } from './portal';
import { FLIGHT_SCENE } from './flight';
import { SHRINK_PERSON, SHRINK_SCENE } from './shrink';
import { BUTTERFLY_FRAGMENT, BUTTERFLY_VERTEX, SHIELD_FRAGMENT, SHIELD_VERTEX } from './spells';

export type Uniforms = Readonly<Record<string, UniformValue>>;

const PASSES = {
  everest: [QUAD_VERTEX, EVEREST],
  portal: [QUAD_VERTEX, PORTAL_SCENE],
  trail: [QUAD_VERTEX, TRAIL_SCENE],
  sparks: [SPARK_VERTEX, SPARK_FRAGMENT],
  floo: [QUAD_VERTEX, FLOO_SCENE],
  flooAfter: [QUAD_VERTEX, FLOO_AFTER],
  powder: [POWDER_VERTEX, POWDER_FRAGMENT],
  hedge: [QUAD_VERTEX, HEDGE_SCENE],
  shrink: [QUAD_VERTEX, SHRINK_SCENE],
  shrinkPerson: [QUAD_VERTEX, SHRINK_PERSON],
  camera: [QUAD_VERTEX, COPY],
  flight: [QUAD_VERTEX, FLIGHT_SCENE],
  shield: [SHIELD_VERTEX, SHIELD_FRAGMENT],
  butterflies: [BUTTERFLY_VERTEX, BUTTERFLY_FRAGMENT],
} as const satisfies Record<string, readonly [string, string]>;
type PassName = keyof typeof PASSES;

const PLACES = ['everest', 'mirror', 'dark'];
const SPARK_SOURCE = { ring: 0, trail: 1, embers: 2 } as const;
const MAX_SPARKS = 5200;
const MAX_EMBERS = 1100;
const TRAIL_SPARKS = 2600;
const THROWN_GRAINS = 1500;
const SETTLING_GRAINS = 6500;
const BUTTERFLIES = 130;
const WHIP_FADES = 2.4;
const WHIP_SPARKS = 650;
const TRAIL_FADES = 0.75;
const GHOSTS = 6;
const GHOST_LAG = 0.022;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Spells, with places in picture heights and y up, and times on the effect clock. */
export interface MagicScene {
  readonly flight?: Flight;
  /** x, y, radius, strength */
  readonly shields: readonly (readonly [number, number, number, number])[];
  /** x, y, time */
  readonly bursts: readonly (readonly [number, number, number])[];
  readonly whips: readonly Trail['points'][];
  /** Seconds that butterflies stay. */
  readonly butterflySeconds: number;
}

export interface Trail {
  /** x, y (up) in picture heights, and the time on the effect clock. Oldest first. */
  readonly points: readonly (readonly [number, number, number])[];
  readonly strength: number;
}

/** Draws the movie vanishes into the current framebuffer. `stage` holds what every effect needs. */
export class MovieEffects {
  private readonly programs = new Map<PassName, Program>();

  private vista: Target | undefined;
  private slicesDrawn = 0;
  /** Share of the sparks and embers to draw. */
  detail = 1;

  private readonly vistaSize: number;

  constructor(private readonly gl: WebGL2RenderingContext, isLight: boolean) {
    this.vistaSize = isLight ? VISTA_SIZE.light : VISTA_SIZE.full;
  }

  /** Compiles one more program or draws one more slice of the view, so a vanish never has to wait for them. */
  prepareNext(): void {
    const next = (Object.keys(PASSES) as PassName[]).find((name) => !this.programs.has(name));
    if (next) this.program(next);
    else if (this.slicesDrawn < VISTA_SLICES) this.drawVistaSlice();
  }

  private drawVistaSlice(): void {
    const { gl, vistaSize: size } = this;
    this.vista ??= createTarget(gl, size, size);
    const height = size / VISTA_SLICES;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.vista.framebuffer);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, this.slicesDrawn * height, size, height);
    this.fill('everest', {});
    gl.disable(gl.SCISSOR_TEST);
    this.slicesDrawn += 1;
  }

  /** Call before drawing, because it changes the framebuffer. */
  prepare(id: MovieId): void {
    if (id === 'portal') this.prepareView();
  }

  prepareView(): void {
    while (this.slicesDrawn < VISTA_SLICES) this.drawVistaSlice();
  }

  draw(id: MovieId, stage: Uniforms, look: MovieLook): void {
    this[id](stage, look);
    this.gl.disable(this.gl.BLEND);
  }

  /** Everything Doctor Strange has in the air, over the camera picture or the sky. */
  magic(stage: Uniforms, { flight, shields, bursts, whips, butterflySeconds }: MagicScene, look: MovieLook): void {
    const { gl } = this;
    if (flight && this.vista) this.fill('flight', { ...stage, vista: { texture: this.vista.texture }, amount: flight.amount, bank: flight.bank, climb: flight.climb, heading: flight.heading, travelled: flight.distance });
    else this.camera(stage);
    for (const points of whips) this.trail(stage, { points, strength: 1 }, look, WHIP_FADES);
    gl.enable(gl.BLEND);
    for (const shield of shields) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.program('shield').use({ ...stage, shield });
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    for (const burst of bursts) {
      this.blend('over');
      this.program('butterflies').use({ ...stage, burst, lasts: butterflySeconds });
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(BUTTERFLIES * Math.max(0.35, this.detail)));
    }
    gl.disable(gl.BLEND);
  }

  camera(stage: Uniforms): void {
    this.fill('camera', { source: stage.live });
  }

  trail(stage: Uniforms, { points, strength }: Trail, look: MovieLook, fades = TRAIL_FADES): void {
    const recent = points.slice(-TRAIL_POINTS);
    const path = new Float32Array(TRAIL_POINTS * 3);
    recent.forEach((point, i) => path.set(point, i * 3));
    const shared = { ...stage, path: { vectors: path }, pathCount: recent.length, strength, fades, thick: fades === WHIP_FADES ? 2.1 : 1 };
    this.blend('add');
    this.fill('trail', shared);
    this.sparks({ ...shared, source: { int: SPARK_SOURCE.trail } }, (fades === WHIP_FADES ? WHIP_SPARKS : TRAIL_SPARKS) * mix(0.3, 1.7, look.levels.sparks));
    this.gl.disable(this.gl.BLEND);
  }

  private portal(stage: Uniforms, { style, levels }: MovieLook): void {
    if (!this.vista) return;
    const shared = { ...stage, vista: { texture: this.vista.texture }, ringSize: mix(0.42, 0.7, levels.size), sparks: levels.sparks, place: { int: Math.max(0, PLACES.indexOf(style)) } };
    this.fill('portal', shared);
    this.sparks({ ...shared, source: { int: SPARK_SOURCE.ring }, strength: 1 }, MAX_SPARKS * mix(0.1, 1, levels.sparks));
  }

  private floo(stage: Uniforms, { style, levels }: MovieLook): void {
    this.fill('floo', { ...stage, height: levels.height, spins: style === 'spin', powder: levels.powder });
    this.grains(stage, levels.powder, false);
    this.grains(stage, levels.powder, true);
    this.sparks({ ...stage, ringSize: 0, source: { int: SPARK_SOURCE.embers }, strength: 1 }, MAX_EMBERS * levels.embers);
  }

  /** The empty room with powder still settling, after the person has gone. */
  settle(stage: Uniforms, { levels }: MovieLook): void {
    this.fill('flooAfter', { ...stage, powder: levels.powder });
    this.grains(stage, levels.powder, true);
    this.gl.disable(this.gl.BLEND);
  }

  private grains(stage: Uniforms, powder: number, settles: boolean): void {
    if ((settles ? (stage.after as number) <= 0 : (stage.elapsed as number) > 2.6) || powder <= 0) return;
    this.blend('over');
    this.program('powder').use({ ...stage, settles });
    this.gl.drawArraysInstanced(this.gl.TRIANGLES, 0, 6, Math.round((settles ? SETTLING_GRAINS : THROWN_GRAINS) * mix(0.25, 1.75, powder) * this.detail));
  }

  private hedge(stage: Uniforms, { style, levels }: MovieLook): void {
    this.fill('hedge', { ...stage, clump: mix(0.05, 0.3, levels.clump), rustle: levels.rustle * 2, peek: levels.peek, soft: style === 'soft' });
  }

  private shrink(stage: Uniforms, { style, levels }: MovieLook): void {
    const shared = { ...stage, shock: levels.shock * 1.6, jolts: style === 'jolts' };
    this.fill('shrink', shared);
    this.blend('over');
    for (let i = levels.trail > 0 ? GHOSTS : 0; i > 0; i--) {
      this.fill('shrinkPerson', { ...shared, lag: i * GHOST_LAG * mix(0.6, 1.5, levels.trail), strength: levels.trail * 0.8 * (1 - i / (GHOSTS + 1)) });
    }
    this.fill('shrinkPerson', { ...shared, lag: 0, strength: 1 });
  }

  private sparks(uniforms: Uniforms, count: number): void {
    const { gl } = this;
    this.blend('add');
    this.program('sparks').use({ ringSize: 0, path: { vectors: new Float32Array(TRAIL_POINTS * 3) }, pathCount: 0, ...uniforms });
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(count * this.detail));
  }

  private fill(name: PassName, uniforms: Uniforms): void {
    this.program(name).use(uniforms);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private blend(how: 'over' | 'add'): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    if (how === 'add') gl.blendFunc(gl.ONE, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  private program(name: PassName): Program {
    const existing = this.programs.get(name);
    if (existing) return existing;
    const [vertex, fragment] = PASSES[name];
    const created = new Program(this.gl, vertex, fragment);
    this.programs.set(name, created);
    return created;
  }
}
