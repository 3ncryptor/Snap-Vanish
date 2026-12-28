import type { SpellId } from './spells';
import type { VanishId } from './vanishes';

export type Phase = 'present' | 'vanishing' | 'vanished' | 'returning';
export type EngineState = 'idle' | 'loading' | 'ready' | 'failed';

export type SnapGoal = 'vanish' | 'return';

/** What a meeting tab tells the popup. */
export interface Status {
  readonly isOn: boolean;
  readonly hasCamera: boolean;
  readonly phase: Phase;
  /** The vanish that is playing or was played last. */
  readonly vanish: VanishId;
  /** The effect is playing in the popup, where only the user sees it. */
  readonly isRehearsing: boolean;
  /** The gesture that is furthest along, from 0 (nothing) to 1 (done). */
  readonly gesture: { readonly id: VanishId; readonly progress: number };
  /** The spell that is furthest along, or in the air. */
  readonly spell: { readonly id: SpellId; readonly progress: number } | undefined;
  readonly engine: EngineState;
  readonly roomReady: boolean;
  readonly canHear: boolean;
}

export type BridgeToPage = { kind: 'preview'; isPractice: boolean } | { kind: 'rehearse' } | { kind: 'power'; isOn: boolean } | { kind: 'settings'; settings: unknown } | { kind: 'snap'; goal?: SnapGoal } | { kind: 'engine' };
/** `preview` is a JPEG of what the meeting sees, for the popup. It never leaves the browser. */
export type PageToBridge = { kind: 'preview'; jpeg: Uint8Array<ArrayBuffer> } | { kind: 'need-engine' } | { kind: 'status'; status: Status };

/** Extension messages between the popup, the background worker and meeting tabs. */
export type TabMessage = { type: 'preview'; isPractice: boolean } | { type: 'rehearse' } | { type: 'get-status' } | { type: 'find-meeting' } | { type: 'snap'; goal: SnapGoal } | { type: 'power'; isOn: boolean };
/** Which meeting a tab is showing, where the address tells us. */
export interface Meeting {
  readonly code: string | null;
}
export type BackgroundMessage =
  | { type: 'badge'; isOn: boolean; phase: Phase }
  | { type: 'is-on'; code: string | null }
  | { type: 'switch'; tabId: number; code: string | null; isOn: boolean };

export const isHidden = ({ phase }: Status): boolean => phase !== 'present';
