<p align="center">
  <a href="https://github.com/3ncryptor/Snap-Vanish/raw/main/design/snap-vanish.mp4"><img src="design/snap-vanish.webp" width="100%" alt="The Snap Vanish trailer: a bored intern snaps out of a video call as dust, a mystic, a dragon, wallpaper, a wizard and a hero."></a>
</p>

<h1 align="center">Snap Vanish</h1>

<p align="center">
  <b>Totally useless. Absolutely worth it.</b><br>
  Snap your fingers on a video call and vanish. Snap again and you're back.
</p>

<p align="center">
  <a href="https://github.com/3ncryptor/Snap-Vanish/releases/latest"><img src="https://img.shields.io/badge/Download-f4b52e?style=for-the-badge" alt="Download"></a>
  <a href="https://github.com/3ncryptor/Snap-Vanish/raw/main/design/snap-vanish.mp4"><img src="https://img.shields.io/badge/Get_the_trailer_with_sound-2f6f73?style=for-the-badge" alt="Get the trailer with sound"></a>
</p>

<p align="center">
  A free Chrome extension for Google Meet, Microsoft Teams and Zoom on the web.<br>
  <a href="#five-ways-out">Exits</a> · <a href="#four-reasons-to-stay">Spells</a> · <a href="#install">Install</a> · <a href="#privacy">Privacy</a> · <a href="docs/development.md">How it's built</a>
</p>

---

This meeting could have been an email. You can't fix that, but you can leave it like a legend.

Make a gesture from a film on camera and you disappear. Everyone else sees an empty room, and your mic goes silent. Do you need this? No. Will it make you more productive? Also no.

## Five ways out

<table>
  <tr>
    <td width="46%"><img src="design/clips/dust.webp" width="400" alt="Drawing of a man blowing away as dust"></td>
    <td>
      <h3>Thanos</h3>
      <p><b>Snap to dust</b></p>
      <p>Press your thumb and middle finger together, then snap.</p>
    </td>
  </tr>
  <tr>
    <td width="46%"><img src="design/clips/portal.webp" width="400" alt="Drawing of a mystic stepping through a gap in the air"></td>
    <td>
      <h3>Doctor Strange</h3>
      <p><b>Step through a portal</b></p>
      <p>Hold one hand up and still. Draw a big circle with two fingers of the other. The portal opens where you drew it.</p>
    </td>
  </tr>
  <tr>
    <td width="46%"><img src="design/clips/fire.webp" width="400" alt="Drawing of a person in a dragon suit filling the screen with fire"></td>
    <td>
      <h3>Harry Potter</h3>
      <p><b>Leave in a burst of Floo fire</b></p>
      <p>Hold up your fist, then throw it down and open your hand.</p>
    </td>
  </tr>
  <tr>
    <td width="46%"><img src="design/clips/hedge.webp" width="400" alt="Drawing of a man fading into wallpaper until only his eyes are left"></td>
    <td>
      <h3>Homer Simpson</h3>
      <p><b>Sink into the background</b></p>
      <p>Hold up both palms and slowly lean back. Your own room closes over you.</p>
    </td>
  </tr>
  <tr>
    <td width="46%"><img src="design/clips/shrink.webp" width="400" alt="Drawing of a man shrinking in his chair"></td>
    <td>
      <h3>Ant-Man</h3>
      <p><b>Shrink to nothing</b></p>
      <p>Fold three fingers and hold thumb and finger wide apart. Slowly pinch them shut, and hold.</p>
    </td>
  </tr>
</table>

<sub>The clips are drawings from the trailer. On a call, the effect happens to your own camera picture, with the gesture described beside it.</sub>

## Four reasons to stay

Pick Doctor Strange and you can also show off without leaving.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="design/clips/fly.webp" width="400" alt="Drawing of a man flying above the clouds">
      <h3>Fly</h3>
      <p>Spread both hands like wings. Tilt to turn, lift to climb, and put them down to land.</p>
    </td>
    <td width="50%" valign="top">
      <img src="design/clips/shield.webp" width="400" alt="Drawing of a hero behind a round shield">
      <h3>Shield</h3>
      <p>Draw a circle with two fingers while the other hand is down, then open your hand. Make a fist to drop it.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="design/clips/butterflies.webp" width="400" alt="Drawing of a wizard releasing butterflies">
      <h3>Butterflies</h3>
      <p>Hold up a fist for a moment, then open your hand where it is.</p>
    </td>
    <td width="50%" valign="top">
      <img src="design/clips/whip.webp" width="400" alt="Drawing of a hero knocking down a slide with a whip of light">
      <h3>Whip</h3>
      <p>Point two fingers and swing them.</p>
    </td>
  </tr>
</table>

## Install

You need Chrome 116 or newer.

1. **Download** `snap-vanish-2.1.0.zip` from the [latest release](https://github.com/3ncryptor/Snap-Vanish/releases/latest) and unzip it somewhere it can stay.
2. **Load it.** Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `snap-vanish` folder.
3. **Pin it** from the puzzle icon in the toolbar, then reload any meeting tab that was already open.

## Your first vanish

1. Join a meeting in the browser with your camera on.
2. Click the Snap Vanish icon, switch it on and wait for **Ready**.
3. Open the settings and pick an exit. The **Gesture** tab shows a hand to copy, and only you see the result while you practise.
4. Close the popup and make the gesture. Make it again to come back.

> [!TIP]
> Lean left and right after you join, so the extension can see the room behind you. Turn off the meeting's own blur or virtual background too.

No free hand? **Alt+Shift+S** (Option+Shift+S on a Mac) does the same.

## Good to know

- **Your mic button won't change.** Nobody hears you, but the button still looks on.
- **The empty room is a still picture.** If someone walks in behind you while you're gone, nobody sees them.
- **It works only in the browser**, not in the Zoom or Teams desktop apps.
- **It's off in every new meeting** until you switch it on.
- **Gestures missed, or vanishing by accident?** Change **Sensitivity**. All but the snap were tuned with computer-drawn hands, so yours may need it.

<details>
<summary><b>Every setting</b></summary>
<br>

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

## Privacy

Your video, sound and hand positions stay in your browser. There is no server, no account and no analytics, and the extension blocks itself from every network address except its own files.

It asks only for storage, to keep your settings, and for access to Meet, Teams and Zoom pages. The meeting still receives your camera picture, with the effect in it, as in any call.

## More

- [How it's built, tested and animated](docs/development.md)
- [Credits for models, clips and music](docs/credits.md)
- [MIT licence](LICENSE). The models, libraries and clips keep their own.

<p align="center"><sub>A fan project, with no connection to the films, the characters or their owners.</sub></p>
