import { numberIn } from './dust-look';
import type { VanishId } from './vanishes';

export type MovieId = Exclude<VanishId, 'dust'>;

/** Everything about a movie vanish that a user can change. */
export interface MovieLook {
  readonly style: string;
  /** #rrggbb */
  readonly color: string;
  /** Each from 0 to 1. */
  readonly levels: Readonly<Record<string, number>>;
}

export interface LevelSpec {
  readonly key: string;
  readonly label: string;
  readonly names: readonly string[];
  readonly initial: number;
}

export interface MovieSpec {
  readonly styleLabel: string;
  /** The first is the one from the film. */
  readonly styles: readonly { readonly value: string; readonly label: string; readonly color: string }[];
  /** The first is the one from the film. Empty when colour is part of the style. */
  readonly colors: readonly (readonly [color: string, name: string])[];
  readonly levels: readonly LevelSpec[];
  readonly seconds: number;
}

const AMOUNT = ['Hint', 'Some', 'Movie', 'Plenty', 'Wild'];

export const MOVIE_SPECS: Readonly<Record<MovieId, MovieSpec>> = {
  portal: {
    styleLabel: 'Where it leads',
    styles: [
      { value: 'everest', label: 'Everest', color: '#cfe4f7' },
      { value: 'mirror', label: 'Mirror Dimension', color: '#9aa7b8' },
      { value: 'dark', label: 'Dark Dimension', color: '#8a4bff' },
    ],
    colors: [['#ff8420', 'Sling ring orange'], ['#ffd34d', 'Gold'], ['#42d6ff', 'Blue'], ['#b45cff', 'Violet'], ['#ff3d3d', 'Scarlet'], ['#4dff9a', 'Agamotto green']],
    levels: [{ key: 'sparks', label: 'Sparks', names: AMOUNT, initial: 0.5 }, { key: 'size', label: 'Ring size', names: ['Small', 'Snug', 'Movie', 'Large', 'Huge'], initial: 0.5 }],
    seconds: 4,
  },
  floo: {
    styleLabel: 'How you go',
    styles: [{ value: 'spin', label: 'Spin away', color: '#3dff7a' }, { value: 'engulf', label: 'Swallowed by flames', color: '#1f9d4d' }],
    colors: [['#1fe45c', 'Floo green'], ['#3fd0ff', 'Blue'], ['#c065ff', 'Violet'], ['#ff9a2e', 'Real fire'], ['#ff5fa8', 'Pink']],
    levels: [{ key: 'powder', label: 'Powder', names: ['Pinch', 'Some', 'Handful', 'Plenty', 'Whole pot'], initial: 0.5 }, { key: 'height', label: 'Flames', names: ['Low', 'Knee high', 'Movie', 'Tall', 'Roaring'], initial: 0.5 }, { key: 'embers', label: 'Embers', names: AMOUNT, initial: 0.5 }],
    seconds: 3.5,
  },
  hedge: {
    styleLabel: 'How your room takes you',
    styles: [
      { value: 'hedge', label: 'Like the hedge', color: '#4f9a3a' },
      { value: 'soft', label: 'Like fog', color: '#aeb7bd' },
    ],
    colors: [],
    levels: [
      { key: 'peek', label: 'Last look', names: ['None', 'Quick', 'Homer', 'Lingering', 'Awkward'], initial: 0.5 },
      { key: 'clump', label: 'Edge', names: ['Fine', 'Leafy', 'Medium', 'Chunky', 'Billowing'], initial: 0.4 },
      { key: 'rustle', label: 'Rustle', names: ['Still', 'Gentle', 'Breezy', 'Shaky', 'Wild'], initial: 0.4 },
    ],
    seconds: 5,
  },
  shrink: {
    styleLabel: 'How you shrink',
    styles: [{ value: 'smooth', label: 'All at once', color: '#e23b32' }, { value: 'jolts', label: 'In jolts', color: '#5f6d80' }],
    colors: [['#ff2d2d', 'Suit red'], ['#4da3ff', 'Quantum blue'], ['#ffc94d', 'Wasp gold'], ['#c065ff', 'Violet']],
    levels: [{ key: 'trail', label: 'After-images', names: AMOUNT, initial: 0.5 }, { key: 'shock', label: 'Shockwave', names: AMOUNT, initial: 0.5 }],
    seconds: 2.5,
  },
};

export const MOVIE_IDS = Object.keys(MOVIE_SPECS) as MovieId[];

export function defaultLook(id: MovieId): MovieLook {
  const { styles, colors, levels } = MOVIE_SPECS[id];
  return { style: styles[0].value, color: colors[0]?.[0] ?? '#ffffff', levels: Object.fromEntries(levels.map(({ key, initial }) => [key, initial])) };
}

export function parseMovieLook(id: MovieId, raw: unknown): MovieLook {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const stored = (typeof value.levels === 'object' && value.levels !== null ? value.levels : {}) as Record<string, unknown>;
  const initial = defaultLook(id);
  const { styles, levels } = MOVIE_SPECS[id];
  return {
    style: styles.find((style) => style.value === value.style)?.value ?? initial.style,
    color: typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color.toLowerCase() : initial.color,
    levels: Object.fromEntries(levels.map((level) => [level.key, numberIn(stored[level.key], 0, 1, level.initial)])),
  };
}

export function surpriseMovieLook(id: MovieId, random: () => number): MovieLook {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const { styles, colors, levels } = MOVIE_SPECS[id];
  return {
    style: pick(styles).value,
    color: colors.length > 0 ? pick(colors)[0] : '#ffffff',
    levels: Object.fromEntries(levels.map(({ key }) => [key, Math.round((0.15 + random() * 0.85) * 20) / 20])),
  };
}
