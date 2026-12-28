/** Everything about the dust that a user can change. */
export const STARTS = ['wind', 'top', 'bottom', 'centre', 'everywhere'] as const;
export type DustStart = (typeof STARTS)[number];

export interface DustLook {
  /** Where the dust blows, in degrees anticlockwise from the right of the picture other people see. */
  readonly direction: number;
  /** Which part crumbles first. `wind` is the side the dust blows towards. */
  readonly start: DustStart;
  /** 0 (fine powder) to 1 (chunky). */
  readonly size: number;
  /** How far the wind carries it. 1 is the Endgame look. */
  readonly force: number;
  /** How much it curls on the way. */
  readonly swirl: number;
  /** 0 (dull) to 1 (burning edges and bright grains). */
  readonly glow: number;
  /** What the grains turn into: a #rrggbb colour, or `natural` to keep your own colours. */
  readonly color: string;
}

export const LOOK_RANGES = {
  size: { min: 0, max: 1 },
  force: { min: 0.2, max: 2 },
  swirl: { min: 0, max: 2.5 },
  glow: { min: 0, max: 1 },
} as const;

export const ASH = '#ebd6c2';
export const DEFAULT_LOOK: DustLook = { direction: 45, start: 'wind', size: 0.2, force: 1, swirl: 1, glow: 0, color: ASH };

export interface Preset {
  readonly name: string;
  readonly look: DustLook;
  readonly duration: number;
}

export const PRESETS: readonly Preset[] = [
  { name: 'Endgame', duration: 3, look: DEFAULT_LOOK },
  { name: 'Embers', duration: 3.5, look: { direction: 90, start: 'bottom', size: 0.5, force: 0.8, swirl: 1.5, glow: 0.9, color: '#ff7a2a' } },
  { name: 'Gold leaf', duration: 4, look: { direction: 45, start: 'wind', size: 0.75, force: 0.6, swirl: 2.1, glow: 0.45, color: '#ffc94d' } },
  { name: 'Sandstorm', duration: 2, look: { direction: 0, start: 'wind', size: 0.05, force: 1.9, swirl: 0.5, glow: 0, color: '#d9b27c' } },
  { name: 'Snowfall', duration: 4, look: { direction: 270, start: 'top', size: 0.55, force: 0.5, swirl: 0.7, glow: 0.4, color: '#d8efff' } },
  { name: 'Shatter', duration: 1.5, look: { direction: 90, start: 'centre', size: 1, force: 1.5, swirl: 0.2, glow: 0, color: 'natural' } },
];

export const numberIn = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function parseLook(raw: unknown): DustLook {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const ranged = (key: keyof typeof LOOK_RANGES): number => numberIn(value[key], LOOK_RANGES[key].min, LOOK_RANGES[key].max, DEFAULT_LOOK[key]);
  const isColor = value.color === 'natural' || (typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color));
  return {
    direction: numberIn(value.direction, 0, 360, DEFAULT_LOOK.direction) % 360,
    start: STARTS.find((start) => start === value.start) ?? DEFAULT_LOOK.start,
    size: ranged('size'),
    force: ranged('force'),
    swirl: ranged('swirl'),
    glow: ranged('glow'),
    color: isColor ? (value.color as string).toLowerCase() : DEFAULT_LOOK.color,
  };
}

/** A look nobody has seen before, kept inside ranges that still read as dust. `random` gives 0 to 1. */
export function surpriseLook(random: () => number): DustLook {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const between = (min: number, max: number): number => Math.round((min + random() * (max - min)) * 20) / 20;
  return {
    direction: Math.floor(random() * 8) * 45 % 360,
    start: pick(STARTS),
    size: between(0, 1),
    force: between(0.4, 1.9),
    swirl: between(0, 2.4),
    glow: between(0, 1),
    color: pick(['natural', ASH, '#ff7a2a', '#ffc94d', '#d8efff', '#d9b27c', '#c8a2ff', '#7fe0a0', '#ff6b8a']),
  };
}
