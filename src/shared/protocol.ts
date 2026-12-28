/** Messages between the meeting page and the AI engine frame, sent over a private MessagePort. */

export interface Hand {
  /** 21 points, x,y,z interleaved, in metres (MediaPipe world space). */
  readonly points: Float32Array;
  /** The same 21 points in the picture, x,y interleaved, as shares of its width and height. */
  readonly image: Float32Array;
  /** Wrist position in the picture, 0..1. */
  readonly x: number;
  readonly y: number;
}

export interface MaskResult {
  readonly width: number;
  readonly height: number;
  /** Two interleaved bytes per pixel: person confidence, then the same mask grown outwards. */
  readonly data: Uint8Array<ArrayBuffer>;
}

export interface FillImage {
  readonly width: number;
  readonly height: number;
  /** RGBA rows from the top. In a request, alpha is 255 where the room is known and 0 where it is not. */
  readonly rgba: Uint8Array<ArrayBuffer>;
}

export interface EngineCalls {
  segment: { request: { bitmap: ImageBitmap }; response: MaskResult };
  hands: { request: { bitmap: ImageBitmap }; response: { hands: Hand[] } };
  fill: { request: FillImage; response: FillImage };
}

export type EngineCall = keyof EngineCalls;

export type EngineRequest = {
  [K in EngineCall]: { id: number; call: K; payload: EngineCalls[K]['request'] };
}[EngineCall];

export type EngineMessage =
  | { kind: 'ready' }
  | { kind: 'failed'; error: string }
  | { kind: 'result'; id: number; payload: unknown }
  | { kind: 'error'; id: number; error: string };

export const ENGINE_PORT = 'snap-vanish:engine-port';
export const PAGE_PORT = 'snap-vanish:page-port';
export const PAGE_HELLO = 'snap-vanish:page-hello';
