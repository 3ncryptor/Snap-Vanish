import { MOVIE_SPECS, type MovieId, type MovieLook } from '../shared/movie-looks';
import { DURATION_RANGE, type Settings } from '../shared/settings';
import { VANISHES } from '../shared/vanishes';
import { addSlider, fillGroup, type Control } from './controls';
import { swatch } from './dom';
import { level, seconds } from './dust-panel';

const div = (className: string, label?: string): HTMLDivElement => {
  const made = document.createElement('div');
  made.className = className;
  if (label) {
    made.setAttribute('role', 'radiogroup');
    made.setAttribute('aria-label', label);
  }
  return made;
};

/** Builds the look of one movie vanish: its style, its colour, and a slider for everything else. */
export function buildMoviePanel(parent: HTMLElement, id: MovieId, change: (patch: Partial<Settings>) => void, current: () => Settings): Control<Settings> {
  const { styleLabel, styles, colors, levels } = MOVIE_SPECS[id];
  const changeLook = (patch: Partial<MovieLook>): void => {
    const { movies } = current();
    change({ movies: { ...movies, [id]: { ...movies[id], ...patch } } });
  };
  const panel = div('movie');
  panel.dataset.movie = id;
  const chips = div('chips', styleLabel);
  const palette = div('palette', `${VANISHES[id].who} colour`);
  const top = div('movie-top');
  top.append(chips, palette);
  const sliders = div('sliders is-movie');
  panel.append(top, sliders);
  parent.append(panel);

  const controls: readonly Control<Settings>[] = [
    fillGroup(chips, {
      id: `${id}-style`,
      options: styles.map(({ value, label, color }) => ({ value, label, mark: swatch(color) })),
      read: ({ movies }) => movies[id].style,
      write: (style) => changeLook({ style }),
    }),
    fillGroup(palette, {
      id: `${id}-color`,
      options: colors.map(([value, label]) => ({ value, label, icon: swatch(value) })),
      read: ({ movies }) => movies[id].color,
      write: (color) => changeLook({ color }),
    }),
    ...levels.map(({ key, label, names }) => addSlider<Settings>(sliders, {
      id: `${id}-${key}`, label, min: 0, max: 1, step: 0.05,
      read: ({ movies }) => movies[id].levels[key],
      write: (value) => changeLook({ levels: { ...current().movies[id].levels, [key]: value } }),
      describe: level(names, 0, 1),
    })),
    ...([['out', 'Vanish'], ['back', 'Return']] as const).map(([key, label]) => addSlider<Settings>(sliders, {
      id: `${id}-${key}`, label, ...DURATION_RANGE, step: 0.5,
      read: ({ times }) => times[id][key],
      write: (value) => change({ times: { ...current().times, [id]: { ...current().times[id], [key]: value } } }),
      describe: seconds,
    })),
  ];
  return {
    show: (settings) => {
      panel.hidden = settings.vanish !== id;
      for (const control of controls) control.show(settings);
    },
  };
}
