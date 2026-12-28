import { ASH, DEFAULT_LOOK, LOOK_RANGES, PRESETS, STARTS, type DustLook, type DustStart } from '../shared/dust-look';
import { DURATION_RANGE, type Settings, type Times } from '../shared/settings';
import { addSlider, fillChoices, type Control } from './controls';
import { arrow, element, swatch } from './dom';

/** Clockwise from the top left, as laid out in the 3 by 3 pad. `null` is the empty middle. */
const DIRECTIONS: readonly (readonly [angle: number, name: string] | null)[] = [
  [135, 'Up and left'], [90, 'Up'], [45, 'Up and right'],
  [180, 'Left'], null, [0, 'Right'],
  [225, 'Down and left'], [270, 'Down'], [315, 'Down and right'],
];
const COLORS: readonly (readonly [color: string, name: string])[] = [
  ['natural', 'Your own colours'], [ASH, 'Ash'], ['#ff7a2a', 'Ember'], ['#ffc94d', 'Gold'], ['#d8efff', 'Snow'], ['#d9b27c', 'Sand'], ['#c8a2ff', 'Violet'], ['#7fe0a0', 'Green'],
];
const START_NAMES: Readonly<Record<DustStart, string>> = { wind: 'Wind side', top: 'Head', bottom: 'Feet', centre: 'Middle', everywhere: 'All at once' };

export const level = (names: readonly string[], min: number, max: number) => (value: number): string =>
  names[Math.min(names.length - 1, Math.floor(((value - min) / (max - min)) * names.length))];
export const seconds = (value: number): string => `${value} s`;

const isSameLook = (a: DustLook, b: DustLook): boolean => (Object.keys(DEFAULT_LOOK) as (keyof DustLook)[]).every((key) => a[key] === b[key]);

/** Builds every control for the dust. `change` saves the new values and plays a preview. */
export function buildDustPanel(change: (patch: Partial<Settings>) => void, current: () => Settings): Control<Settings> {
  const changeLook = (patch: Partial<DustLook>): void => change({ dust: { ...current().dust, ...patch } });
  const look = element('look-sliders', HTMLDivElement);
  const motion = element('motion-sliders', HTMLDivElement);
  const lookSlider = (parent: HTMLElement, key: keyof typeof LOOK_RANGES, label: string, names: readonly string[]): Control<Settings> => {
    const { min, max } = LOOK_RANGES[key];
    return addSlider(parent, { id: key, label, min, max, step: 0.05, read: ({ dust }) => dust[key], write: (value) => changeLook({ [key]: value }), describe: level(names, min, max) });
  };
  const withTimes = (times: Partial<Times>): Partial<Settings> => ({ times: { ...current().times, dust: { ...current().times.dust, ...times } } });
  const timeSlider = (key: keyof Times, label: string): Control<Settings> =>
    addSlider(motion, { id: `dust-${key}`, label, ...DURATION_RANGE, step: 0.5, read: ({ times }) => times.dust[key], write: (value) => change(withTimes({ [key]: value })), describe: seconds });

  const custom = element('custom-color', HTMLInputElement);
  custom.addEventListener('input', () => changeLook({ color: custom.value }));

  const controls: readonly Control<Settings>[] = [
    fillChoices({
      id: 'presets',
      options: PRESETS.map(({ name, look: { color } }) => ({ value: name, label: name, mark: swatch(color) })),
      read: ({ dust }) => PRESETS.find((preset) => isSameLook(preset.look, dust))?.name ?? '',
      write: (name) => {
        const preset = PRESETS.find((one) => one.name === name);
        if (preset) change({ dust: preset.look, ...withTimes({ out: preset.duration, back: preset.duration }) });
      },
    }),
    fillChoices({
      id: 'colors',
      options: COLORS.map(([value, label]) => ({ value, label, icon: swatch(value) })),
      read: ({ dust }) => dust.color,
      write: (color) => changeLook({ color }),
    }),
    lookSlider(look, 'size', 'Grain size', ['Powder', 'Fine', 'Medium', 'Coarse', 'Chunky']),
    lookSlider(look, 'glow', 'Glow', ['None', 'Faint', 'Warm', 'Bright', 'Burning']),
    timeSlider('out', 'Vanish'),
    timeSlider('back', 'Return'),
    lookSlider(motion, 'force', 'Wind', ['Still', 'Breeze', 'Steady', 'Strong', 'Storm']),
    lookSlider(motion, 'swirl', 'Swirl', ['Straight', 'Gentle', 'Curly', 'Wild', 'Chaos']),
    fillChoices({
      id: 'start',
      options: STARTS.map((value) => ({ value, label: START_NAMES[value] })),
      read: ({ dust }) => dust.start,
      write: (value) => changeLook({ start: STARTS.find((start) => start === value) ?? 'wind' }),
    }),
    fillChoices({
      id: 'direction',
      options: DIRECTIONS.map((one) => one && { value: String(one[0]), label: one[1], icon: arrow(one[0]) }),
      read: ({ dust }) => String(dust.direction),
      write: (value) => changeLook({ direction: Number(value) }),
    }),
  ];
  return {
    show: (settings) => {
      for (const control of controls) control.show(settings);
      const { color } = settings.dust;
      const isCustom = !COLORS.some(([known]) => known === color);
      custom.parentElement?.classList.toggle('is-chosen', isCustom);
      if (color !== 'natural') custom.value = color;
    },
  };
}
