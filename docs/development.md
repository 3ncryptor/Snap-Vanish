# How Snap Vanish is built

[Back to the README](../README.md)

## How it works

```mermaid
flowchart LR
  camera[Camera and mic] --> page[page.js<br>in the meeting page]
  page <--> bridge[bridge.js]
  bridge <--> popup[Popup]
  page <--> engine[engine.html<br>AI in its own frame]
  page --> meeting[Meet, Teams or Zoom]
```

`page.js` replaces the camera and mic tracks the site receives. The AI runs in a separate extension frame, because meeting sites block that kind of code in their own page.

| Part | What happens | Where |
| --- | --- | --- |
| Hands | MediaPipe tracks 21 points per hand. | `src/engine` |
| Snap | Looks for the middle finger dropping quickly from thumb to palm. A blurred snap also needs a click in the sound within 350 ms. | `src/page/gestures/snap-detector.ts`, `src/page/click-detector.ts` |
| Movie gestures | One detector per gesture. A reader runs them together and picks one, so a fist on its way to one gesture does not set off another. | `src/page/gestures` |
| Spells | Turns hand positions into flight, shields, butterflies and whips. | `src/page/spells` |
| Room | MediaPipe separates you from the background. The real room builds up from what is seen around you, and MI-GAN paints the rest. | `src/page/room-keeper.ts`, `src/engine/guard.ts` |
| Effects | Drawn with WebGL 2 and no extra AI. Detail drops when a machine falls behind. | `src/page/effects`, `src/page/quality.ts` |

## Build it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/3ncryptor/Snap-Vanish.git
cd Snap-Vanish
npm install
npm run build
```

Then load `dist/snap-vanish` from `chrome://extensions`, with **Developer mode** on.

## Commands and tests

| Command | What it does |
| --- | --- |
| `npm run build` | Builds `dist/snap-vanish`. |
| `npm test` | Runs the unit tests, including recorded hands and an hour of random hand movement. |
| `npm run typecheck` | Checks the types. |
| `npm run package` | All of the above, then makes the zip in `dist`. |

The browser tests run the built extension in Chromium against a stand-in meeting page with a filmed camera. They need Playwright's Chromium, Python 3, Pillow and numpy:

```bash
npx playwright install chromium
python3 scripts/make-test-video.py /tmp/snap-feed
node tests/e2e/make-gesture-feeds.mjs /tmp/snap-feed
npm run test:e2e -- /tmp/snap-feed
```

The others in `tests/e2e` take the same folder: `controls`, `customise`, `gestures`, `spells` and `practice`. `late-install` needs none.

## The trailer

The trailer is animated in code with [Remotion](https://www.remotion.dev). Its characters are our own drawings. The music is Edvard Grieg's "In the Hall of the Mountain King" (1875, public domain), arranged and played by [`make-sound.py`](../video/make-sound.py), with no recordings or samples.

You need Python 3, Pillow and NumPy. The titles use Avenir Next Condensed, which comes with macOS; elsewhere they fall back to another font.

```bash
cd video
npm install
npm run render   # out/snap-vanish.mp4
npm run webp     # the looping pictures in design, from the rendered trailer
npm run studio   # edit, after the first render
```
