import { Easing, interpolate } from 'remotion';

export const INK = '#f5f4f2';
export const BLACK = '#0b0b0c';
export const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
export const W = 1920;
export const H = 1080;

export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const IN = Easing.bezier(0.7, 0, 0.84, 0);
export const BOTH = Easing.bezier(0.76, 0, 0.24, 1);

/** Goes from one value to another between two frames, and stays put outside them. */
export const ramp = (frame: number, from: number, to: number, a = 0, b = 1, easing: (t: number) => number = OUT): number =>
  interpolate(frame, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
