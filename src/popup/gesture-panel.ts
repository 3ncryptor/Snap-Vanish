import type { Settings } from '../shared/settings';
import type { Status } from '../shared/status';
import { SPELL_IDS, SPELLS, type GuideId, type SpellId } from '../shared/spells';
import { VANISHES, type VanishId } from '../shared/vanishes';
import { addSlider, fillGroup, type Control } from './controls';
import { describeSensitivity } from './describe';
import { element } from './dom';
import { GuideView } from './guide-view';

/** Shows how the gesture is done, and how far the user's own attempt is. */
export class GesturePanel implements Control<Settings> {
  private readonly steps = element('steps', HTMLOListElement);
  private readonly meter = element('meter', HTMLDivElement);
  private readonly isUsed = element('gesture-on', HTMLInputElement);
  private readonly sensitivity: Control<Settings>;
  private readonly guide: GuideView | undefined;
  private readonly lessons = element('lessons', HTMLDivElement);
  private readonly isUsedLabel = element('gesture-on-label', HTMLSpanElement);
  private readonly lesson: Control<Settings>;
  /** What is being taught: the chosen vanish, or one of Doctor Strange's spells. */
  private id: GuideId | undefined;
  private spell: SpellId | undefined;
  private vanish: VanishId | undefined;
  private isOpen = false;

  constructor(change: (patch: Partial<Settings>) => void, current: () => Settings) {
    this.sensitivity = addSlider(element('gesture-sliders', HTMLDivElement), {
      id: 'sensitivity', label: 'Sensitivity', min: 0, max: 1, step: 0.05,
      read: ({ sensitivity }) => sensitivity,
      write: (sensitivity) => change({ sensitivity }),
      describe: describeSensitivity,
    });
    this.isUsed.addEventListener('change', () => {
      const { gestures, vanish } = current();
      if (this.spell) change({ spells: this.isUsed.checked });
      else change({ gestures: { ...gestures, [vanish]: this.isUsed.checked } });
    });
    this.lesson = fillGroup(this.lessons, {
      id: 'lesson',
      options: [{ value: 'portal', label: 'Portal' }, ...SPELL_IDS.map((id) => ({ value: id, label: SPELLS[id].label }))],
      read: () => this.spell ?? 'portal',
      write: (value) => {
        this.spell = SPELL_IDS.find((id) => id === value);
        this.show(current());
      },
    });
    this.guide = this.makeGuide();
  }

  show(settings: Settings): void {
    this.sensitivity.show(settings);
    if (settings.vanish !== this.vanish) this.spell = undefined;
    this.vanish = settings.vanish;
    this.lessons.hidden = settings.vanish !== 'portal';
    this.lesson.show(settings);
    this.isUsed.checked = this.spell ? settings.spells : settings.gestures[settings.vanish];
    this.isUsedLabel.textContent = this.spell ? 'Spells in meetings' : 'Works in meetings';
    const id = this.spell ?? settings.vanish;
    if (this.id === id) return;
    this.id = id;
    const steps = this.spell ? SPELLS[this.spell].steps : VANISHES[settings.vanish].steps;
    this.steps.replaceChildren(...steps.map((text) => {
      const step = document.createElement('li');
      step.textContent = text;
      return step;
    }));
    if (this.isOpen) this.guide?.play(this.id);
  }

  /** The animation runs only while it can be seen. */
  setOpen(isOpen: boolean): void {
    if (isOpen === this.isOpen) return;
    this.isOpen = isOpen;
    if (isOpen && this.id) this.guide?.play(this.id);
    else this.guide?.stop();
  }

  showAttempt(status: Status | undefined): void {
    const attempt = this.spell ? status?.spell : status?.gesture;
    const reached = attempt?.id === this.id ? attempt?.progress ?? 0 : 0;
    const isDone = this.spell ? reached >= 1 : Boolean(status?.isRehearsing);
    const progress = isDone ? 1 : reached;
    this.meter.classList.toggle('is-done', isDone);
    this.meter.style.setProperty('--progress', String(progress));
    this.meter.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  /** Without WebGL the written steps still explain the gesture. */
  private makeGuide(): GuideView | undefined {
    const canvas = element('guide', HTMLCanvasElement);
    try {
      return new GuideView(canvas, (current) => {
        for (const [i, step] of [...this.steps.children].entries()) step.classList.toggle('is-now', i === current);
      });
    } catch (error) {
      console.warn('The gesture animation is not available', error);
      canvas.hidden = true;
      return undefined;
    }
  }
}
