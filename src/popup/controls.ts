import { element } from './dom';

export interface Control<S> {
  /** Shows the value these settings have. */
  readonly show: (settings: S) => void;
}

export interface SliderOptions<S> {
  readonly id: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly read: (settings: S) => number;
  readonly write: (value: number) => void;
  readonly describe: (value: number) => string;
}

/** Adds a labelled slider to `parent`. */
export function addSlider<S>(parent: HTMLElement, options: SliderOptions<S>): Control<S> {
  const { id, label, min, max, step, read, write, describe } = options;
  const field = document.createElement('div');
  field.className = 'field';
  const name = document.createElement('label');
  name.htmlFor = id;
  name.textContent = label;
  const output = document.createElement('output');
  output.htmlFor.add(id);
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', id, min: String(min), max: String(max), step: String(step) });
  input.addEventListener('input', () => write(input.valueAsNumber));
  field.append(name, output, input);
  parent.append(field);
  return {
    show: (settings) => {
      const value = read(settings);
      input.value = String(value);
      input.style.setProperty('--fill', `${((value - min) / (max - min)) * 100}%`);
      output.value = describe(value);
    },
  };
}

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
  /** Drawn in place of the label, which then becomes the tooltip. */
  readonly icon?: Element;
  /** Drawn before the label. */
  readonly mark?: Element;
  readonly note?: string;
  readonly isDisabled?: boolean;
}

export interface ChoiceOptions<S> {
  readonly id: string;
  /** `null` leaves an empty place. */
  readonly options: readonly (ChoiceOption | null)[];
  readonly read: (settings: S) => string;
  readonly write: (value: string) => void;
}

/** Fills the container with this id with one choice per option. */
export function fillChoices<S>({ id, options, read, write }: ChoiceOptions<S>): Control<S> {
  const group = element(id, HTMLElement as unknown as new () => HTMLElement);
  return fillGroup(group, { id, options, read, write });
}

/** Fills this container with one choice per option. */
export function fillGroup<S>(group: HTMLElement, { id, options, read, write }: ChoiceOptions<S>): Control<S> {
  group.append(...options.map((option) => {
    if (!option) return document.createElement('span');
    const label = document.createElement('label');
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name: id, value: option.value, disabled: option.isDisabled ?? false });
    label.append(input);
    if (option.icon) {
      label.title = option.label;
      input.setAttribute('aria-label', option.label);
      label.append(option.icon);
    } else {
      if (option.mark) label.append(option.mark);
      label.append(option.label);
    }
    if (option.note) {
      const note = document.createElement('small');
      note.textContent = option.note;
      label.append(note);
    }
    return label;
  }));
  // `click` also fires for the arrow keys, and for the current choice, which plays the preview again.
  group.addEventListener('click', ({ target }) => {
    if (target instanceof HTMLInputElement && target.type === 'radio') write(target.value);
  });
  return {
    show: (settings) => {
      const value = read(settings);
      for (const input of group.querySelectorAll<HTMLInputElement>('input[type="radio"]')) input.checked = input.value === value;
    },
  };
}
