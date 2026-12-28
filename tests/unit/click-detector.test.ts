import { describe, expect, test } from 'vitest';
import { ClickDetector } from '../../src/page/click-detector';
import { loadWav } from './fixtures';

const RATE = 48000;

function clicks(samples: Float32Array, sampleRate = RATE): number[] {
  const detector = new ClickDetector(sampleRate);
  const chunk = Math.round(sampleRate / 100);
  const found: number[] = [];
  for (let i = 0; i < samples.length; i += chunk) if (detector.push(samples.subarray(i, i + chunk))) found.push(i / sampleRate);
  return found;
}

const synth = (seconds: number, wave: (t: number, i: number) => number): Float32Array =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => wave(i / RATE, i));
const noise = (i: number): number => ((Math.sin(i * 12.9898) * 43758.5453) % 1);

describe('ClickDetector', () => {
  // Times are positions in the sound track, which in some clips starts later than the picture.
  test.each([
    ['snapping', 1],
    ['snap', 1],
    ['alt', 4],
  ])('hears every real snap in %s and nothing else', (clip, count) => {
    const { samples, sampleRate } = loadWav(clip);
    expect(clicks(samples, sampleRate)).toHaveLength(count);
  });

  test('ignores silence and steady noise', () => {
    expect(clicks(new Float32Array(RATE))).toEqual([]);
    expect(clicks(synth(2, (_, i) => noise(i) * 0.05)).filter((t) => t > 0.3)).toEqual([]);
  });

  test('ignores voice-like tones and long hiss', () => {
    const voice = synth(2, (t) => Math.max(0, Math.sin(t * 9)) * 0.3 * [1, 2, 3, 5, 8].reduce((s, h) => s + Math.sin(2 * Math.PI * 140 * h * t) / h, 0));
    const hiss = synth(2, (t, i) => (t > 0.5 && t < 0.9 ? noise(i) * 0.2 : 0));
    expect(clicks(voice)).toEqual([]);
    expect(clicks(hiss)).toEqual([]);
  });
});
