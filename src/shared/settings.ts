import { DEFAULT_LOOK, numberIn, parseLook, type DustLook } from './dust-look';
import { defaultLook, MOVIE_IDS, MOVIE_SPECS, parseMovieLook, type MovieId, type MovieLook } from './movie-looks';
import { VANISH_IDS, type VanishId } from './vanishes';

/** Seconds each way. */
export interface Times {
  readonly out: number;
  readonly back: number;
}

export interface Settings {
  /** 0 (strict) to 1 (loose). */
  readonly sensitivity: number;
  /** What the button and the shortcut do. */
  readonly vanish: VanishId;
  /** Which gestures are listened for. */
  readonly gestures: Readonly<Record<VanishId, boolean>>;
  /** Doctor Strange's spells work in meetings, while he is the chosen vanish. */
  readonly spells: boolean;
  readonly times: Readonly<Record<VanishId, Times>>;
  readonly dust: DustLook;
  readonly movies: Readonly<Record<MovieId, MovieLook>>;
}

export const DURATION_RANGE = { min: 1, max: 8 } as const;
const DUST_SECONDS = 3;

type Raw = Record<string, unknown>;
const asRecord = (raw: unknown): Raw => (typeof raw === 'object' && raw !== null ? (raw as Raw) : {});
const each = <K extends string, V>(ids: readonly K[], make: (id: K) => V): Record<K, V> => Object.fromEntries(ids.map((id) => [id, make(id)])) as Record<K, V>;
export const defaultSeconds = (id: VanishId): number => (id === 'dust' ? DUST_SECONDS : MOVIE_SPECS[id].seconds);

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 0.6,
  vanish: 'dust',
  gestures: each(VANISH_IDS, () => true),
  spells: true,
  times: each(VANISH_IDS, (id) => ({ out: defaultSeconds(id), back: defaultSeconds(id) })),
  dust: DEFAULT_LOOK,
  movies: each(MOVIE_IDS, defaultLook),
};

/** Builds valid settings from anything found in storage. */
export function parseSettings(raw: unknown): Settings {
  const value = asRecord(raw);
  const [gestures, times, movies] = [asRecord(value.gestures), asRecord(value.times), asRecord(value.movies)];
  const seconds = (stored: unknown, fallback: number): number => numberIn(stored, DURATION_RANGE.min, DURATION_RANGE.max, fallback);
  return {
    sensitivity: numberIn(value.sensitivity, 0, 1, DEFAULT_SETTINGS.sensitivity),
    vanish: VANISH_IDS.find((id) => id === value.vanish) ?? DEFAULT_SETTINGS.vanish,
    gestures: each(VANISH_IDS, (id) => gestures[id] !== false),
    spells: value.spells !== false,
    times: each(VANISH_IDS, (id) => {
      const stored = asRecord(times[id]);
      // Version 1.0 had one `duration`, for the dust, and kept its direction outside `dust`.
      const out = seconds(stored.out ?? (id === 'dust' ? value.duration : undefined), defaultSeconds(id));
      return { out, back: seconds(stored.back, out) };
    }),
    dust: parseLook(value.dust ?? { direction: value.direction }),
    movies: each(MOVIE_IDS, (id) => parseMovieLook(id, movies[id])),
  };
}
