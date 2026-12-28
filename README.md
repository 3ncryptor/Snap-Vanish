<p align="center">
  <a href="https://github.com/3ncryptor/Snap-Vanish/raw/main/design/snap-vanish.mp4"><img src="design/snap-vanish.webp" width="800" alt="The Snap Vanish film. You left this meeting an hour ago. Your face didn't. Make it official."></a>
</p>

<h1 align="center">Snap Vanish</h1>

<p align="center">
  <b>You left this meeting an hour ago. Make it official.</b><br>
  A Chrome extension for Google Meet, Microsoft Teams and Zoom on the web.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.1.0-1c1c1e" alt="Version 2.1.0">
  <img src="https://img.shields.io/badge/Chrome-116%2B-1c1c1e" alt="Chrome 116 or newer">
  <img src="https://img.shields.io/badge/Manifest-V3-1c1c1e" alt="Manifest V3">
  <img src="https://img.shields.io/badge/AI-runs_in_your_browser-1c1c1e" alt="The AI runs in your browser">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-1c1c1e" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="https://github.com/3ncryptor/Snap-Vanish/raw/main/design/snap-vanish.mp4">Get the film with sound</a> ·
  <a href="https://github.com/3ncryptor/Snap-Vanish/releases/latest">Download</a> ·
  <a href="#install">Install</a> ·
  <a href="#the-vanishes">Vanishes</a> ·
  <a href="#doctor-stranges-spells">Spells</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#how-it-works">How it works</a>
</p>

Do you need this? No. Will it make you more productive? Also no.

But make a gesture from a film on camera and you vanish. Everyone else sees an empty room, and your mic goes silent. Make the gesture again and you come back.

The hand tracking, the effects and the AI that fills in the room behind you all run in your browser.

## The vanishes

| | Gesture |
| --- | --- |
| **Thanos**<br>Snap to dust | Press thumb and middle finger together, then snap. |
| **Doctor Strange**<br>Sling ring portal | Hold one hand up and still. Draw a big circle with two fingers of the other. The portal opens where you drew it. |
| **Harry Potter**<br>Floo powder | Hold up your fist, then throw it down and open your hand. |
| **Homer Simpson**<br>Into the hedge | Hold up both palms and slowly lean back. Your own room closes over you. |
| **Ant-Man**<br>Suit shrink | Fold three fingers and hold thumb and finger wide apart. Slowly pinch them shut, and hold. |

## Doctor Strange's spells

With Doctor Strange chosen, you can also stay in the call and show off. Spells do nothing while another vanish is chosen.

| Spell | Gesture |
| --- | --- |
| **Fly** | Spread both hands like wings. Tilt them to turn, lift them to climb, put them down to land. |
| **Shield** | Draw a circle with two fingers while the other hand is down, then open your hand. The shield follows it. Make a fist to drop it. |
| **Butterflies** | Hold up a fist for a moment, then open your hand where it is. |
| **Whip** | Point two fingers and swing them. |

## Install

You need Chrome 116 or newer.

1. Download `snap-vanish-2.1.0.zip` from the [latest release](https://github.com/3ncryptor/Snap-Vanish/releases/latest) and unzip it somewhere it can stay. Chrome loads the extension from that folder every time.
2. Open `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked** and pick the `snap-vanish` folder.
3. Click the puzzle icon in the toolbar and pin **Snap Vanish**.
4. Reload any meeting tab that was already open.

To build it yourself instead, you need [Node.js](https://nodejs.org) 22 or newer. Then load `dist/snap-vanish` as above.

```bash
git clone https://github.com/3ncryptor/Snap-Vanish.git
cd Snap-Vanish
npm install
npm run build
```

## Use

1. Join a meeting in the browser with your camera on.
2. Click the Snap Vanish icon and switch it on. It is off in every new meeting until you do.
3. Wait for **Ready**, usually a few seconds.
4. Open the settings and pick a vanish. The **Gesture** tab shows an animated hand to copy and a bar that fills as you copy it. While that tab is open, only you see the result.
5. Close the popup and make the gesture.

**Alt+Shift+S** (Option+Shift+S on a Mac) vanishes and returns without a gesture. If it does nothing, another extension has that shortcut. Choose a new one with **Change shortcut**.

Each vanish has its own looks, colours, strengths and timing. **Preview** plays them in the popup only.

<details>
<summary><b>All settings</b></summary>

| Setting | What it does |
| --- | --- |
| On/off switch | For this meeting only. While off, your camera passes through unchanged and no AI is loaded. |
| Vanish / Come back | Does the chosen vanish without a gesture. |
| Preview | Plays the chosen vanish in the popup only. It also plays after every change. |
| Works in meetings | Listens for this gesture in meetings. Every vanish has its own. |
| Spells in meetings | Listens for Doctor Strange's spells in meetings. Shown when you pick a spell in the Gesture tab. |
| Sensitivity | For all gestures. Lower it if you vanish by accident. Raise it if gestures are missed. |
| Look: Thanos | Six ready-made looks, colour, grain size and glow. Under Motion: time, wind, swirl, where it starts and direction. |
| Look: Doctor Strange | Everest, the Mirror Dimension or the Dark Dimension, spark colour and amount, and ring size. |
| Look: Harry Potter | Spin away or be swallowed by flames, colour, flame height, embers and powder. |
| Look: Homer Simpson | Like the hedge or like fog, how long your face stays, how ragged the edge is, and rustle. |
| Look: Ant-Man | Shrink all at once or in jolts, colour, after-images and shockwave. |
| Vanish, Return | 1 to 8 seconds, set separately for each vanish. |
| Surprise me, Reset | A random look, or back to the film. |

</details>

### For a convincing empty room

- **Lean left and right after you join**, or step out of view for two seconds. The extension remembers every bit of room it sees, and AI paints only what it has never seen.
- **Turn off the meeting's own blur or virtual background.** It would treat the empty room as something to blur.

## Good to know

- **The meeting's mic button does not change.** The extension silences the sound itself, so nobody hears you, but the button still looks on. If you were already muted, you stay muted when you come back.
- **The empty room is a still picture** with camera noise added. If someone walks in behind you while you are gone, nobody sees them.
- **Changing camera or headset keeps you gone.** One minute after a call ends, everything resets.
- **It works only in the browser**, not in the Zoom or Teams desktop apps.
- **It adjusts to the computer.** If frames come late, the drawing gets simpler until it keeps up. Without a graphics chip it still works, but uses far more of the processor.
- **The movie gestures and spells are new.** They were tuned with computer-drawn hands, so adjust **Sensitivity** if yours are missed. A very dark room or slow webcam can also hide a gesture.

## Privacy

- Video, sound and hand positions stay in your browser. There is no server, account or analytics.
- The extension's security policy blocks every network address except its own files. The build also removes MediaPipe's usage reporting to Google.
- It asks only for storage, to keep your settings, and for access to Meet, Teams and Zoom pages.

The meeting itself still receives your camera picture, with the effect in it, as it does in any call.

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

## Develop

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

The film at the top is made with [Remotion](https://www.remotion.dev). The effects on the person are recordings of the extension, and the soundtrack is generated by a script. The [script and shot list](video/SCRIPT.md) and the source are in `video`. You need Python 3, Pillow and NumPy:

```bash
cd video
npm install
npm run render   # out/snap-vanish.mp4
npm run webp     # out/snap-vanish.webp, from the rendered film
npm run studio   # edit, after the first render
```

## Credits

**Software and models.** Full licences are in [THIRD_PARTY_NOTICES.txt](static/THIRD_PARTY_NOTICES.txt).

| File | Source | SHA-256 starts |
| --- | --- | --- |
| `hand_landmarker.task` | [Google MediaPipe](https://github.com/google-ai-edge/mediapipe) | `fbc2a300` |
| `selfie_multiclass.tflite` | Google MediaPipe | `c6748b12` |
| `selfie_segmenter.tflite` | Google MediaPipe | `191ac952` |
| `migan.onnx` | [`andraniksargsyan/migan`](https://huggingface.co/andraniksargsyan/migan), by an author of MI-GAN | `6f1f3530` |

**Pictures and test material**, all from Wikimedia Commons. None of it is in the extension.

| Work | Author | Licence | Used for |
| --- | --- | --- | --- |
| [Tattooed woman with laptop](https://commons.wikimedia.org/wiki/File:Tattooed_woman_with_laptop_(Unsplash).jpg) | Brooke Cagle | CC0 | The person in the film |
| [Snapping fingers](https://commons.wikimedia.org/wiki/File:Snapping_fingers.ogv) | Mx. Granger | CC0 | Filmed snap and hand positions |
| [6-7 hand gesture 2025](https://commons.wikimedia.org/wiki/File:6-7_hand_gesture_2025.webm) | Buster-Nutt-67 | CC0 | Hand positions |
| [Finger snap](https://commons.wikimedia.org/wiki/File:Finger_snap.ogv) | akaniji | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Sound and hand positions, taken from the clip |
| [Alt Finger Snap](https://commons.wikimedia.org/wiki/File:Alt_Finger_Snap.ogv) | Bequw | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Sound and hand positions, taken from the clip |
| [HandWaveExample](https://commons.wikimedia.org/wiki/File:HandWaveExample.webm) | NMu11er | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Hand positions, taken from the clip |

## Licence

The code is under the [MIT licence](LICENSE). The models, libraries, pictures and clips listed above keep their own.

This is a fan project. It has no connection to the films, the characters or their owners.
