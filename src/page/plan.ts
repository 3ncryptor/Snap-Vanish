import type { GestureSpot } from './gestures/gesture';
import type { VanishId } from '../shared/vanishes';

/** One vanish or return: which one, and where the gesture was made, if it was started by one. */
export interface VanishPlan {
  readonly id: VanishId;
  readonly spot?: GestureSpot;
}
