import type { Settings } from '../shared/settings';
import { isHidden, type Status } from '../shared/status';
import { VANISHES } from '../shared/vanishes';

/** `isOn` is the switch for the meeting in front; undefined means no meeting page is open. */
export type Power = boolean | 'needs-reload' | undefined;

export interface View {
  readonly title: string;
  readonly hint: string;
  readonly canSnap: boolean;
  /** What the main button says. */
  readonly action: string;
  /** Who is on the little stage: nobody lit, you, or an empty chair. */
  readonly scene: 'off' | 'waiting' | 'here' | 'gone';
}

const VANISH = 'Vanish';
const RETURN = 'Come back';
const RELOAD = 'Reload tab';

/** Picks the words the popup shows. */
export function describe(isOn: Power, statuses: readonly Status[], { vanish, gestures }: Pick<Settings, 'vanish' | 'gestures'>): View {
  if (isOn === undefined) return { title: 'No meeting open', hint: 'Open Meet, Teams or Zoom in this browser.', canSnap: false, action: VANISH, scene: 'off' };
  if (isOn === 'needs-reload') return { title: 'Reload this meeting', hint: 'It was open before Snap Vanish.', canSnap: true, action: RELOAD, scene: 'off' };
  if (!isOn) return { title: 'Off', hint: 'Switch on to use it in this meeting.', canSnap: false, action: VANISH, scene: 'off' };
  if (statuses.some(isHidden) && !statuses.every(isHidden)) {
    return { title: 'Still visible in one meeting', hint: 'You are gone in another tab. Come back there first.', canSnap: true, action: RETURN, scene: 'gone' };
  }
  const [status] = statuses;
  if (!status) {
    return { title: 'Waiting for your camera', hint: 'Turn your camera on in the meeting.', canSnap: false, action: VANISH, scene: 'waiting' };
  }
  if (status.phase === 'vanishing') return { title: 'Vanishing', hint: 'Your mic is already silent.', canSnap: false, action: VANISH, scene: 'gone' };
  if (status.phase === 'returning') return { title: 'Coming back', hint: 'Your mic turns back on at the end.', canSnap: false, action: RETURN, scene: 'here' };
  if (status.phase === 'vanished') {
    return { title: 'Gone', hint: `Muted and out of sight. ${Object.values(gestures).some(Boolean) ? 'Make the gesture again to return.' : 'Press the button to return.'}`, canSnap: true, action: RETURN, scene: 'gone' };
  }
  if (status.engine === 'failed') return { title: 'The AI could not start', hint: 'Reload the meeting page to try again.', canSnap: false, action: VANISH, scene: 'waiting' };
  if (status.engine !== 'ready' || !status.roomReady) {
    return { title: 'Learning your room', hint: 'Lean side to side for a moment.', canSnap: false, action: VANISH, scene: 'waiting' };
  }
  if (status.isRehearsing) return { title: 'Preview', hint: 'Only you can see this.', canSnap: true, action: VANISH, scene: 'here' };
  return {
    title: 'Ready',
    hint: gestures[vanish] ? VANISHES[vanish].how : 'Press the button. The gesture is off.',
    canSnap: true,
    action: VANISH,
    scene: 'here',
  };
}

export function describeSensitivity(value: number): string {
  if (value < 0.2) return 'Very strict';
  if (value < 0.45) return 'Strict';
  if (value < 0.75) return 'Balanced';
  return 'Loose';
}
