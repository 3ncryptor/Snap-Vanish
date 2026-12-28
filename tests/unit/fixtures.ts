import { readFileSync } from 'node:fs';
import type { Hand } from '../../src/shared/protocol';

export type Frames = readonly (readonly Hand[])[];

/** Older recordings have no picture points, so work them out from the wrist and the 3D points. */
function flatten({ x, y, points }: { x: number; y: number; points: number[] }): number[] {
  const SCALE = 1.6; // a hand of ordinary size, filling about a sixth of the picture
  return Array.from({ length: 21 }, (_, i) => [x + ((points[i * 3] - points[0]) * SCALE * 9) / 16, y + (points[i * 3 + 1] - points[1]) * SCALE]).flat();
}

export function loadHands(name: string): { fps: number; frames: Frames } {
  const { fps, frames } = JSON.parse(readFileSync(`tests/fixtures/${name}.json`, 'utf8'));
  return {
    fps,
    frames: frames.map((hands: { x: number; y: number; points: number[]; image?: number[] }[]) =>
      hands.map((hand) => ({ ...hand, points: Float32Array.from(hand.points), image: Float32Array.from(hand.image ?? flatten(hand)) }))),
  };
}

/** Reads a 16-bit mono WAV. */
export function loadWav(name: string): { sampleRate: number; samples: Float32Array } {
  const file = readFileSync(`tests/fixtures/${name}.wav`);
  const start = file.indexOf('data') + 8;
  const samples = new Float32Array(Math.floor((file.length - start) / 2));
  for (let i = 0; i < samples.length; i++) samples[i] = file.readInt16LE(start + i * 2) / 32768;
  return { sampleRate: file.readUInt32LE(24), samples };
}
