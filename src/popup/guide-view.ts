import { GUIDE_HEIGHT, guideAt } from '../shared/guides';
import { GUIDE_IDS, type GuideId } from '../shared/spells';
import { HAND_FRAGMENT, HAND_VERTEX } from './hand-shader';

/** What the popup shows of each guide: its middle and height in palms, close enough to see every finger. */
const FRAMING: Readonly<Record<GuideId, { readonly x: number; readonly y: number; readonly height: number }>> = {
  dust: { x: -0.2, y: -0.2, height: 2.9 },
  portal: { x: 0, y: 0.05, height: 3.6 },
  floo: { x: 0, y: -0.2, height: 3.9 },
  hedge: { x: 0, y: -0.05, height: 3.1 },
  shrink: { x: 0.05, y: 0.05, height: 2.7 },
  fly: { x: 0, y: -0.1, height: 4.3 },
  shield: { x: 0, y: 0, height: 4 },
  butterflies: { x: 0, y: 0.1, height: 3.4 },
  whip: { x: 0, y: 0, height: 3.6 },
};
const WIDE = { x: 0, y: 0, height: GUIDE_HEIGHT };

/** Plays the hand animation that shows how a gesture is done. Runs only while it is on screen. */
export class GuideView {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private id: GuideId = 'dust';
  private startedAt = 0;
  private request = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly onStep: (step: number) => void) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, HAND_VERTEX], [gl.FRAGMENT_SHADER, HAND_FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Could not create a shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Guide shader: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.bindVertexArray(gl.createVertexArray());
    this.program = program;
  }

  play(id: GuideId): void {
    this.id = id;
    this.startedAt = performance.now();
    if (this.request === 0) this.request = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.request);
    this.request = 0;
  }

  /** Draws one moment of a guide. */
  draw(id: GuideId, seconds: number, isLit = true, isWide = false): number {
    const { x, y, height } = isWide ? WIDE : FRAMING[id];
    const { gl, canvas, program } = this;
    const { hands, light, fade, step } = guideAt(id, seconds);
    const uniform = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.uniform3fv(uniform('joints'), hands.flatMap((hand) => hand.flat()));
    gl.uniform1f(uniform('handCount'), hands.length);
    gl.uniform2f(uniform('view'), (height * canvas.width) / canvas.height, height);
    gl.uniform2f(uniform('middle'), x, y);
    gl.uniform1f(uniform('fade'), fade);
    gl.uniform1f(uniform('time'), seconds);
    gl.uniform3f(uniform('light'), light.x, light.y, isLit ? light.amount : 0);
    gl.uniform1f(uniform('angle'), light.angle);
    gl.uniform1f(uniform('effect'), GUIDE_IDS.indexOf(id));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return step;
  }

  private readonly tick = (now: number): void => {
    this.onStep(this.draw(this.id, Math.max(0, now - this.startedAt) / 1000));
    this.request = requestAnimationFrame(this.tick);
  };
}
