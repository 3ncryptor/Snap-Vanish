import type { FillImage, Hand } from '../shared/protocol';
import { DEFAULT_SETTINGS, type Settings } from '../shared/settings';
import type { SnapGoal, Status } from '../shared/status';
import { EngineClient } from './engine-client';
import { GestureReader, type ReadOptions, type Reading } from './gestures/gesture-reader';
import { MicListener } from './mic-listener';
import { Pipeline, type CastMagic, type PipelineHost, type SparkTrail } from './pipeline';
import type { VanishPlan } from './plan';
import { Session } from './session';
import { SpellBook, type SpellAttempt } from './spells/spell-book';
import type { MicGate } from './tracks';

/** After the dust settles, wait this long before looking for the next snap. */
const REST_MS = 700;
/** With no camera and no mic for this long, the call is over. Sites stop both for a moment when a device changes. */
const CALL_OVER_MS = 60_000;
/** How long a rehearsal shows the empty room before you come back. */
const REHEARSAL_PAUSE_MS = 500;
/** Long enough to watch the powder settle. */
const FLOO_PAUSE_MS = 3800;

/** The popup asks for pictures many times a second while practising. Without one for this long, practice is over. */
const PRACTICE_MS = 1500;
/** Sparks grow from nothing at this much of a circle, and fade this fast if it is not finished. */
const TRAIL_FROM = 0.2;
const TRAIL_FULL = 0.45;
const TRAIL_FADE_MS = 500;
const COACH_STEP = 0.1;
/** From here on a vanish gesture is under way, and hands inside it cast no spells. */
const VANISH_UNDER_WAY = 0.55;
const DEFAULT_ASPECT = 16 / 9;

/** Owns everything in one meeting page. */
export class Controller implements PipelineHost {
  readonly engine: EngineClient;
  readonly session: Session;
  readonly rehearsal: Session;
  private readonly pipelines = new Set<Pipeline>();
  private readonly reader = new GestureReader();
  private reading: Reading = { id: 'dust', progress: 0 };
  private readonly spells = new SpellBook();
  private spell: SpellAttempt | undefined;
  private reported: { readonly id: string; readonly progress: number; readonly spell?: SpellAttempt } = { id: 'dust', progress: 0 };
  private drawing: { readonly path: SparkTrail['path']; readonly strength: number; readonly time: number } | undefined;
  private practiceUntil = -Infinity;
  private aspect = DEFAULT_ASPECT;
  private readonly mic: MicListener;
  private currentSettings: Settings = DEFAULT_SETTINGS;
  private room: FillImage | undefined;
  private isSwitchedOn = false;
  private quietUntil = 0;
  private callOver: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly gate: MicGate, requestEngine: () => void, private readonly report: (status: Status) => void) {
    this.engine = new EngineClient(requestEngine, () => this.onChange());
    this.mic = new MicListener(() => {
      if (!this.isResting() && this.reader.click(performance.now(), this.readOptions())) this.perform({ id: 'dust' });
    });
    this.rehearsal = new Session(() => performance.now(), (phase) => {
      if (phase === 'vanished') this.endRehearsalSoon();
      if (phase === 'present') this.quietUntil = performance.now() + REST_MS;
      this.forgetHands();
      this.onChange();
    });
    this.session = new Session(() => performance.now(), (phase) => {
      this.gate.shut(phase !== 'present');
      this.quietUntil = performance.now() + REST_MS;
      this.forgetHands();
      this.onChange();
    });
  }

  settings(): Settings {
    return this.currentSettings;
  }

  get isOn(): boolean {
    return this.isSwitchedOn;
  }

  get isGestureLikely(): boolean {
    return this.reading.progress > 0 || this.spells.isFlying;
  }

  get trail(): SparkTrail | undefined {
    if (!this.drawing) return undefined;
    const { path, strength, time } = this.drawing;
    const left = 1 - (performance.now() - time) / TRAIL_FADE_MS;
    return left > 0 ? { path, strength: strength * Math.min(1, left * 1.4), isPrivate: this.isPractising } : undefined;
  }

  get cast(): CastMagic | undefined {
    const magic = this.knowsSpells ? this.spells.casts(performance.now()) : undefined;
    return magic && { magic, isPrivate: this.isPractising };
  }

  private get knowsSpells(): boolean {
    const { vanish, spells } = this.currentSettings;
    return vanish === 'portal' && (spells || this.isPractising);
  }

  private get isPractising(): boolean {
    return performance.now() < this.practiceUntil;
  }

  private readOptions(): ReadOptions {
    const { sensitivity, gestures, vanish } = this.currentSettings;
    // While practising, only the vanish on show counts, even if its gesture is switched off for meetings.
    return { sensitivity, aspect: this.aspect, isEnabled: (id) => (this.isPractising ? id === vanish : gestures[id]) };
  }

  private forgetHands(): void {
    this.reader.reset();
    this.spells.reset();
    this.spell = undefined;
    this.reading = { id: 'dust', progress: 0 };
    this.drawing = undefined;
  }

  sharedRoom(): FillImage | undefined {
    return this.room;
  }

  applySettings(settings: Settings): void {
    this.currentSettings = settings;
    if (!this.knowsSpells) this.spells.reset();
  }

  switchTo(isOn: boolean): void {
    if (isOn === this.isSwitchedOn) return;
    this.isSwitchedOn = isOn;
    if (!isOn) this.session.reset();
    this.rehearsal.reset();
    this.forgetHands();
    this.onChange();
  }

  addCamera(track: MediaStreamTrack): MediaStreamTrack {
    const pipeline = new Pipeline(track, this);
    this.pipelines.add(pipeline);
    this.onChange();
    return pipeline.output;
  }

  /** `isPractice` keeps gestures between the user and the popup, so the meeting sees none of it. */
  preview(isPractice: boolean, onPreview: (jpeg: Uint8Array<ArrayBuffer>) => void): void {
    this.practiceUntil = isPractice ? performance.now() + PRACTICE_MS : -Infinity;
    this.primary()?.preview(onPreview);
  }

  private endRehearsalSoon(): void {
    const { run } = this.rehearsal;
    setTimeout(() => {
      const isSameRun = this.rehearsal.run === run && this.rehearsal.phase === 'vanished';
      if (isSameRun) this.rehearsal.toggle(this.currentSettings.times[this.rehearsal.plan.id].back);
    }, this.rehearsal.plan.id === 'floo' ? FLOO_PAUSE_MS : REHEARSAL_PAUSE_MS);
  }

  /** Plays the effect once in the popup, starting over if it is already playing. */
  rehearse(plan: VanishPlan = { id: this.currentSettings.vanish }): void {
    if (!this.isSwitchedOn || this.session.phase !== 'present' || !this.primary()?.isRoomReady || this.engine.state !== 'ready') return;
    this.rehearsal.reset();
    this.rehearsal.toggle(this.currentSettings.times[plan.id].out, plan);
  }

  /** A gesture was made. */
  private perform(plan: VanishPlan): void {
    if (this.session.phase === 'present' && this.isPractising) this.rehearse(plan);
    else this.snap(undefined, plan);
  }

  /** Without a `goal`, this switches between here and gone. Without a `plan`, you return the way you left. */
  snap(goal?: SnapGoal, plan?: VanishPlan): void {
    if (!this.isSwitchedOn) return;
    const { phase } = this.session;
    if ((goal === 'vanish' && phase !== 'present') || (goal === 'return' && phase !== 'vanished')) return;
    const camera = this.primary();
    if (phase === 'vanished' && !camera) return this.session.reset();
    if (phase === 'present') {
      if (!camera?.isRoomReady || this.engine.state !== 'ready') return;
      this.room = camera.copyRoom();
    }
    this.rehearsal.reset();
    const { vanish, times } = this.currentSettings;
    const chosen = plan ?? { id: phase === 'present' ? vanish : this.session.plan.id };
    this.session.toggle(phase === 'present' ? times[chosen.id].out : times[chosen.id].back, chosen);
  }

  onHands(pipeline: Pipeline, hands: readonly Hand[], time: number, aspect: number): void {
    if (pipeline !== this.primary() || this.isResting() || !this.isSwitchedOn) return;
    this.aspect = aspect;
    const reading = this.reader.read(hands, time, this.readOptions());
    // In the air, hands steer and nothing else. With a shield up, a second circle is a second shield.
    const isTaken = this.session.phase === 'present' && this.knowsSpells && (this.spells.isFlying || (this.spells.hasShield && reading.id === 'portal'));
    const isBusy = !isTaken && reading.id !== 'dust' && reading.progress >= (reading.id === 'portal' ? Number.MIN_VALUE : VANISH_UNDER_WAY);
    this.spell = this.session.phase === 'present' && this.knowsSpells ? this.spells.update(this.reader.hands, time, isBusy) : undefined;
    this.reading = isTaken ? { id: 'portal', progress: 0 } : reading;
    if (isTaken) return this.tellNews();
    if (reading.id === 'portal' && reading.path) {
      const strength = Math.min(1, Math.max(0, (reading.progress - TRAIL_FROM) / (TRAIL_FULL - TRAIL_FROM)));
      this.drawing = { path: reading.path, strength, time: performance.now() };
    }
    if (reading.progress >= 1) return this.perform({ id: reading.id, spot: reading.spot });
    this.tellNews();
  }

  /** Tells the popup when a gesture or spell has moved on. */
  private tellNews(): void {
    const { reading, reported, spell } = this;
    const hasMoved = (now: number, before: number): boolean => Math.abs(now - before) >= COACH_STEP || (now === 0 && before > 0) || (now >= 1 && before < 1);
    const isNews = reading.id !== reported.id || hasMoved(reading.progress, reported.progress) || spell?.id !== reported.spell?.id || hasMoved(spell?.progress ?? 0, reported.spell?.progress ?? 0);
    if (isNews) this.onChange();
  }

  onChange(): void {
    for (const pipeline of this.pipelines) if (!pipeline.isLive) this.pipelines.delete(pipeline);
    const hasCamera = this.pipelines.size > 0;
    const siteMic = this.gate.tracks[0];
    this.watchForCallEnd(!hasCamera && !siteMic && this.session.phase !== 'present');
    const wantsAi = hasCamera && this.isSwitchedOn;
    if (wantsAi) this.engine.start();
    const wantsMic = (): boolean => this.pipelines.size > 0 && this.gate.tracks.length > 0 && this.isSwitchedOn;
    if (siteMic && wantsMic()) this.mic.start(siteMic, wantsMic).catch((error) => console.warn('[Snap Vanish] No snap sound', error));
    else if (!wantsMic()) this.mic.stop();
    const { id, progress } = this.reading;
    this.reported = { id, progress, spell: this.spell };
    this.report(this.status());
  }

  status(): Status {
    return {
      isOn: this.isSwitchedOn,
      hasCamera: this.pipelines.size > 0,
      phase: this.session.phase,
      vanish: this.session.plan.id,
      isRehearsing: this.rehearsal.phase !== 'present',
      gesture: { id: this.reading.id, progress: this.reading.progress },
      spell: this.spell && { id: this.spell.id, progress: this.spell.progress },
      engine: this.engine.state,
      roomReady: this.primary()?.isRoomReady ?? false,
      canHear: this.mic.isLive,
    };
  }

  /** Keeps the next call from starting invisible and muted, without revealing the user during this one. */
  private watchForCallEnd(isIdle: boolean): void {
    if (!isIdle) {
      clearTimeout(this.callOver);
      this.callOver = undefined;
      return;
    }
    this.callOver ??= setTimeout(() => {
      this.callOver = undefined;
      this.session.reset();
    }, CALL_OVER_MS);
  }

  /** The newest camera is the one in use; sites often leave a preview running behind it. */
  private primary(): Pipeline | undefined {
    return [...this.pipelines].filter((pipeline) => pipeline.isLive).pop();
  }

  private isResting(): boolean {
    const { phase } = this.session;
    return phase === 'vanishing' || phase === 'returning' || (phase === 'present' && this.rehearsal.phase !== 'present') || performance.now() < this.quietUntil;
  }
}
