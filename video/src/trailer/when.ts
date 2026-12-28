/** Where each scene starts, in frames. A beat is 15 frames. make-sound.py uses the same numbers. */
export const T = {
  slides: 0, cardOne: 120, closer: 180, cardTwo: 240, wake: 300, snap: 390, shock: 450,
  mystic: 510, dragon: 600, wallpaper: 690, tiny: 780, wizard: 840, hero: 930, fly: 1050, back: 1140, legend: 1200, lesson: 1260,
  reviews: 1410, reviewTwo: 1455, reviewThree: 1500, logo: 1545, stinger: 1695, end: 1785,
} as const;
/** When each of them snaps, counted from the start of the lesson. Gerald never does. */
export const SNAPS = { nisha: 15, leo: 45, mei: 60, intern: 75, cat: 105 } as const;
