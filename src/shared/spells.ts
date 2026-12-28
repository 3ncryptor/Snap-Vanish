import { VANISH_IDS, type VanishId } from './vanishes';

/** What Doctor Strange can do without leaving. They work only while he is the chosen vanish. */
export const SPELL_IDS = ['fly', 'shield', 'butterflies', 'whip'] as const;
export type SpellId = (typeof SPELL_IDS)[number];

export interface Spell {
  readonly label: string;
  readonly steps: readonly string[];
}

export const SPELLS: Readonly<Record<SpellId, Spell>> = {
  fly: { label: 'Fly', steps: ['Spread both hands out like wings', 'Tilt them to turn, lift them to climb', 'Put your hands down to land'] },
  shield: { label: 'Shield', steps: ['Point two fingers, other hand down', 'Draw a circle, then open your hand', 'Move it around. Make a fist to drop it'] },
  butterflies: { label: 'Butterflies', steps: ['Hold up a fist for a moment', 'Open your hand where it is'] },
  whip: { label: 'Whip', steps: ['Point two fingers', 'Swing them through the air'] },
};

/** Everything the popup can teach with moving hands. */
export type GuideId = VanishId | SpellId;
export const GUIDE_IDS: readonly GuideId[] = [...VANISH_IDS, ...SPELL_IDS];
