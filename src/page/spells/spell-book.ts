import type { SpellId } from '../../shared/spells';
import { gap, isFist, isOpen, openness, type HandShape, type Spot } from '../gestures/hand-shape';
import { latest, type HandTrack } from '../gestures/hand-tracks';
import { drawnCircle } from '../gestures/portal-gesture';

/** Places are shares of the picture height from the top left, times are in milliseconds. */
export interface PathPoint extends Spot {
  readonly time: number;
}
export interface Shield extends Spot {
  readonly radius: number;
  /** 0 to 1 as it forms, and back to 0 as it fades. */
  readonly strength: number;
}
export interface Flight {
  /** 0 on the ground, 1 in the air. */
  readonly amount: number;
  /** Lean in radians, to the picture's right when positive. */
  readonly bank: number;
  readonly climb: number;
  /** How far the flight has turned and travelled so far. */
  readonly heading: number;
  readonly distance: number;
}
export interface Magic {
  readonly flight?: Flight;
  readonly shields: readonly Shield[];
  /** Where and when butterflies were let go. */
  readonly bursts: readonly PathPoint[];
  readonly whips: readonly (readonly PathPoint[])[];
}
export interface SpellAttempt {
  readonly id: SpellId;
  readonly progress: number;
}

const WINGS_MS = 420;
const MIN_WINGS_SHARE = 0.8;
const MIN_WINGSPAN = 2.4; // palms
const MIN_REACH = 0.8;
/** Hands may leave the picture for this long before you land. */
const LANDS_AFTER_MS = 1100;
const TAKE_OFF_MS = 1100;
const LANDING_MS = 900;
const MAX_BANK = 0.6;
const SMOOTH_MS = 220;

/** A little short of a full turn, because the tracker can lose the first part of it. */
const CIRCLE_TURNS = 0.85;
const SHIELD_PALMS = 1.75;
const FORM_MS = 420;
const FADE_MS = 380;
const SHIELD_LOST_MS = 700;
const DROP_FIST_MS = 220;

const FIST_MS = 300;
const OPENS_WITHIN_MS = 420;
const MAX_FIST_DRIFT = 0.55;
export const BUTTERFLY_MS = 4600;
const NEXT_BURST_MS = 1200;

const WHIP_MS = 1000;
const MIN_WHIP_POINTS = 4;
/** Fingers that hardly move leave no fire. A share of the picture height. */
const MIN_WHIP_REACH = 0.08;
const POINTING = 0.86;
const MIN_POINTING_SHARE = 0.7;
const FOLDED = 0.74;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const isPointing = ({ straight }: HandShape): boolean => straight[0] >= POINTING && straight[1] >= POINTING && straight[2] <= FOLDED && straight[3] <= FOLDED + 0.08;

interface Held {
  readonly track: number;
  readonly since: number;
  readonly place: Spot;
  readonly radius: number;
  readonly seenAt: number;
  readonly fistSince?: number;
  readonly endedAt?: number;
}
interface Flying {
  readonly since: number;
  readonly seenAt: number;
  readonly restHeight: number;
  readonly bank: number;
  readonly climb: number;
  readonly heading: number;
  readonly distance: number;
  readonly movedAt: number;
  readonly endedAt?: number;
}

/** Both hands flat, fingers pointing away from each other. */
function areWings(left: HandShape, right: HandShape): boolean {
  const reaches = (hand: HandShape, side: 1 | -1): boolean => isOpen(hand) && hand.aim.x * side >= MIN_REACH && Math.abs(hand.aim.x) > Math.abs(hand.aim.y) * 1.1;
  return reaches(left, -1) && reaches(right, 1) && gap(left.palm, right.palm) >= ((left.size + right.size) / 2) * MIN_WINGSPAN;
}

const byPlace = (hands: readonly HandTrack[]): readonly HandTrack[] => [...hands].sort((a, b) => latest(a).palm.x - latest(b).palm.x);

/** Turns what the hands do into Doctor Strange's magic, and remembers what is in the air. */
export class SpellBook {
  private flying: Flying | undefined;
  private shields: readonly Held[] = [];
  private bursts: readonly PathPoint[] = [];
  private whips: ReadonlyMap<number, readonly PathPoint[]> = new Map();

  get isFlying(): boolean {
    return this.flying !== undefined && this.flying.endedAt === undefined;
  }

  get hasShield(): boolean {
    return this.shields.some(({ endedAt }) => endedAt === undefined);
  }

  reset(): void {
    this.flying = undefined;
    this.shields = [];
    this.bursts = [];
    this.whips = new Map();
  }

  /** `isBusy` means that a vanish gesture is well under way, so nothing new starts. Returns the spell that is furthest along. */
  update(hands: readonly HandTrack[], time: number, isBusy: boolean): SpellAttempt | undefined {
    if (this.isFlying) {
      this.steer(hands, time);
      return { id: 'fly', progress: 1 };
    }
    const wings = this.takeOff(hands, time);
    if (wings >= 1) return { id: 'fly', progress: 1 };
    const circle = this.conjure(hands, time, isBusy);
    const burst = this.release(hands, time, isBusy);
    const whip = this.lash(hands, time, isBusy);
    const attempts: readonly SpellAttempt[] = [{ id: 'fly', progress: wings }, { id: 'shield', progress: circle }, { id: 'butterflies', progress: burst }, { id: 'whip', progress: whip }];
    const best = attempts.reduce((a, b) => (b.progress > a.progress ? b : a));
    return best.progress > 0 ? best : undefined;
  }

  /** What is in the air right now, or undefined if nothing is. */
  casts(now: number): Magic | undefined {
    const flight = this.flightAt(now);
    const shields = this.shields.flatMap(({ since, endedAt, place, radius }) => {
      const strength = Math.min(1, (now - since) / FORM_MS) * (endedAt === undefined ? 1 : 1 - (now - endedAt) / FADE_MS);
      return strength > 0 ? [{ ...place, radius, strength }] : [];
    });
    const bursts = this.bursts.filter(({ time }) => now - time < BUTTERFLY_MS);
    const whips = [...this.whips.values()].map((path) => path.filter(({ time }) => now - time < WHIP_MS)).filter((path) => path.length >= MIN_WHIP_POINTS && path.some((point) => gap(point, path[0]) >= MIN_WHIP_REACH));
    if (!flight && shields.length + bursts.length + whips.length === 0) return undefined;
    return { flight, shields, bursts, whips };
  }

  private flightAt(now: number): Flight | undefined {
    const { flying } = this;
    if (!flying) return undefined;
    const isLost = flying.endedAt === undefined && now - flying.seenAt > LANDS_AFTER_MS;
    if (isLost) this.flying = { ...flying, endedAt: now };
    const { since, endedAt, bank, climb, heading, distance, movedAt } = this.flying as Flying;
    const up = Math.min(1, (now - since) / TAKE_OFF_MS);
    const amount = endedAt === undefined ? up : up - (now - endedAt) / LANDING_MS;
    if (endedAt !== undefined && amount <= 0) {
      this.flying = undefined;
      return undefined;
    }
    const passed = Math.min(400, now - movedAt) / 1000;
    return { amount, bank, climb, heading: heading + bank * passed, distance: distance + passed };
  }

  private takeOff(hands: readonly HandTrack[], time: number): number {
    if (hands.length !== 2 || this.flying) return 0;
    const [left, right] = byPlace(hands);
    if (!areWings(latest(left), latest(right))) return 0;
    const [a, b] = [left, right].map(({ shapes }) => shapes.filter((shape) => time - shape.time <= WINGS_MS));
    const pairs = a.flatMap((shape) => b.filter((other) => other.time === shape.time).map((other) => areWings(shape, other)));
    const [firstLeft, firstRight] = [left, right].map(({ shapes }) => shapes.findLast((shape) => time - shape.time >= WINGS_MS));
    const isSteady = pairs.filter(Boolean).length >= Math.max(3, pairs.length * MIN_WINGS_SHARE);
    if (!isSteady) return 0.3;
    if (!firstLeft || !firstRight || !areWings(firstLeft, firstRight)) return 0.6;
    const height = (latest(left).palm.y + latest(right).palm.y) / 2;
    this.flying = { since: time, seenAt: time, restHeight: height, bank: 0, climb: 0, heading: 0, distance: 0, movedAt: time };
    this.shields = [];
    this.whips = new Map();
    return 1;
  }

  private steer(hands: readonly HandTrack[], time: number): void {
    const flying = this.flying as Flying;
    const passed = Math.min(400, time - flying.movedAt);
    const seconds = passed / 1000;
    const moved = { heading: flying.heading + flying.bank * seconds, distance: flying.distance + seconds, movedAt: time };
    const open = byPlace(hands.filter((hand) => openness(latest(hand)) >= 0.7));
    if (open.length < 2) {
      this.flying = { ...flying, ...moved };
      return;
    }
    const [left, right] = [latest(open[0]).palm, latest(open[open.length - 1]).palm];
    const keep = Math.exp(-passed / SMOOTH_MS);
    const bank = clamp(Math.atan2(right.y - left.y, Math.max(0.05, right.x - left.x)), -MAX_BANK, MAX_BANK);
    const climb = clamp((flying.restHeight - (left.y + right.y) / 2) * 3, -1, 1);
    this.flying = { ...flying, ...moved, seenAt: time, bank: flying.bank * keep + bank * (1 - keep), climb: flying.climb * keep + climb * (1 - keep) };
  }

  /** A circle drawn with one hand becomes a shield in front of it, and stays there until the hand closes or leaves. */
  private conjure(hands: readonly HandTrack[], time: number, isBusy: boolean): number {
    this.shields = this.shields
      .filter(({ endedAt }) => endedAt === undefined || time - endedAt < FADE_MS)
      .map((shield) => this.follow(shield, hands, time));
    let best = this.hasShield ? 1 : 0;
    if (isBusy) return best;
    for (const track of hands) {
      if (this.shields.some((shield) => shield.track === track.id && shield.endedAt === undefined)) continue;
      const circle = drawnCircle(track, time);
      if (!circle || circle.stretch.filter(isPointing).length < circle.stretch.length * MIN_POINTING_SHARE) continue;
      best = Math.max(best, Math.min(1, circle.turns / CIRCLE_TURNS));
      if (circle.turns < CIRCLE_TURNS) continue;
      const { size } = latest(track);
      this.shields = [...this.shields, { track: track.id, since: time, place: circle.center, radius: Math.max(circle.radius, size * SHIELD_PALMS), seenAt: time }];
      this.whips = new Map([...this.whips].filter(([id]) => id !== track.id));
    }
    return best;
  }

  private follow(shield: Held, hands: readonly HandTrack[], time: number): Held {
    if (shield.endedAt !== undefined) return shield;
    const track = hands.find(({ id }) => id === shield.track);
    if (!track) return time - shield.seenAt > SHIELD_LOST_MS ? { ...shield, endedAt: time } : shield;
    const hand = latest(track);
    const fistSince = isFist(hand) ? shield.fistSince ?? time : undefined;
    if (fistSince !== undefined && time - fistSince >= DROP_FIST_MS) return { ...shield, endedAt: time };
    const keep = Math.exp(-(time - shield.seenAt) / 70);
    const ease = (from: number, to: number): number => from * keep + to * (1 - keep);
    const place = { x: ease(shield.place.x, hand.palm.x), y: ease(shield.place.y, hand.palm.y) };
    return { ...shield, fistSince, place, radius: ease(shield.radius, hand.size * SHIELD_PALMS), seenAt: time };
  }

  /** A fist that is held and then opens where it is lets butterflies out. */
  private release(hands: readonly HandTrack[], time: number, isBusy: boolean): number {
    this.bursts = this.bursts.filter((burst) => time - burst.time < BUTTERFLY_MS);
    if (time - (this.bursts[this.bursts.length - 1]?.time ?? -Infinity) < NEXT_BURST_MS) return 1;
    let best = 0;
    for (const { id, shapes } of hands) {
      if (this.shields.some(({ track }) => track === id)) continue;
      const now = shapes[shapes.length - 1];
      const lastFist = shapes.findLastIndex(isFist);
      if (lastFist < 0 || now.time - shapes[lastFist].time > OPENS_WITHIN_MS) continue;
      const until = shapes[lastFist].time;
      const held = shapes.filter((shape) => shape.time <= until && until - shape.time <= FIST_MS);
      const isHeld = shapes.some((shape) => until - shape.time >= FIST_MS) && held.filter(isFist).length >= held.length * 0.85;
      if (!isHeld || held.some((shape) => gap(shape.palm, now.palm) > now.size * MAX_FIST_DRIFT)) continue;
      best = Math.max(best, 0.5);
      if (!isOpen(now) || now.rise < 0.8 || isBusy) continue;
      this.bursts = [...this.bursts, { ...now.palm, time }];
      best = 1;
    }
    return best;
  }

  /** Two pointing fingers leave fire behind them. */
  private lash(hands: readonly HandTrack[], time: number, isBusy: boolean): number {
    const next = new Map([...this.whips].map(([id, path]) => [id, path.filter((point) => time - point.time < WHIP_MS)] as const).filter(([, path]) => path.length > 0));
    let best = 0;
    if (!isBusy) {
      for (const { id, shapes } of hands) {
        const recent = shapes.slice(-3);
        if (recent.length < 3 || !recent.every(isPointing) || this.shields.some((shield) => shield.track === id && shield.endedAt === undefined)) continue;
        const now = recent[recent.length - 1];
        const path = [...(next.get(id) ?? []), { ...now.tip, time }];
        next.set(id, path);
        const length = path.slice(1).reduce((sum, point, i) => sum + gap(point, path[i]), 0) / now.size;
        best = Math.max(best, clamp(length / 4, 0, 1));
      }
    }
    this.whips = next;
    return best;
  }
}
