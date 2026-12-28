/** Where each scene starts, in frames. One beat is 15 frames, and every cut lands on one. */
export const FPS = 30;
export const AT = {
  call: 0, truth: 225, face: 300, silence: 345, snap: 360,
  portal: 480, fly: 600, fire: 705, hedge: 825, shrink: 945, black: 1050,
  need: 1065, no: 1110, productive: 1140, alsoNo: 1200, logo: 1245, encore: 1395, end: 1485,
} as const;

/** Meeting talk: what is said, when, and where it hangs. x and y are shares of the frame from the middle. */
export const TALK: readonly { readonly at: number; readonly text: string; readonly x: number; readonly y: number; readonly size: number }[] = [
  { at: 28, text: 'Can everyone see my screen?', x: -0.13, y: 0.3, size: 74 },
  { at: 66, text: "You're on mute.", x: 0.24, y: -0.3, size: 92 },
  { at: 96, text: "Let's circle back to that.", x: -0.23, y: -0.13, size: 78 },
  { at: 120, text: 'Sorry, go ahead.', x: 0.27, y: 0.16, size: 70 },
  { at: 138, text: 'No, you go.', x: -0.3, y: 0.12, size: 84 },
  { at: 153, text: 'Quick question.', x: 0.02, y: -0.4, size: 88 },
  { at: 166, text: 'Can you hear me now?', x: 0.18, y: 0.37, size: 76 },
  { at: 177, text: "Let's take this offline.", x: -0.2, y: -0.29, size: 82 },
  { at: 187, text: 'Per my last email', x: 0.31, y: -0.09, size: 66 },
  { at: 195, text: 'Just to add to that', x: -0.29, y: 0.4, size: 80 },
  { at: 202, text: 'One last thing.', x: -0.04, y: 0.07, size: 120 },
  { at: 209, text: 'One more last thing.', x: 0.06, y: 0.23, size: 128 },
];
