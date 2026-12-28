// Films the popup's own guide hands in front of a person, for tests/e2e/gestures.mjs.
// Usage: node tests/e2e/make-gesture-feeds.mjs <feed folder with calm.mjpeg> [vanish and spell ids]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { closeSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join, resolve } from 'node:path';

const FPS = 30;
const CALM_SECONDS = { before: 2.5, after: 4.5 };
const folder = process.argv[2];
const ids = process.argv[3]?.split(',') ?? ['portal', 'floo', 'hedge', 'shrink', 'fly', 'shield', 'butterflies', 'whip'];
setTimeout(() => { console.error('timed out'); process.exit(1); }, 110_000).unref();

const calm = readFileSync(join(folder, 'calm.mjpeg'));
const still = calm.subarray(0, calm.indexOf(Buffer.from([0xff, 0xd9])) + 2).toString('base64');
const { outputFiles: [{ text: code }] } = await build({
  stdin: { contents: "import { GuideView } from './src/popup/guide-view'; import { GUIDE_SECONDS } from './src/shared/guides'; Object.assign(window, { GuideView, GUIDE_SECONDS });", resolveDir: resolve('.'), loader: 'ts' },
  bundle: true, write: false, format: 'iife', target: 'chrome120',
});
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
for (const id of ids) {
  const page = await browser.newPage();
  await page.addScriptTag({ content: code });
  const file = openSync(join(folder, `gesture-${id}.mjpeg`), 'w');
  await page.exposeFunction('save', (frame) => { writeSync(file, Buffer.from(frame, 'base64')); });
  await page.evaluate(async ({ id, still, FPS, CALM_SECONDS }) => {
    const person = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${still}`)).blob());
    const hands = document.createElement('canvas');
    Object.assign(hands, { width: 960, height: 540 });
    const guide = new GuideView(hands, () => undefined);
    const picture = document.createElement('canvas');
    Object.assign(picture, { width: 1280, height: 720 });
    const context = picture.getContext('2d');
    const base64 = () => picture.toDataURL('image/jpeg', 0.85).split(',')[1];
    context.drawImage(person, 0, 0, 1280, 720);
    const calmFrame = base64();
    const calmFor = async (seconds) => { for (let i = 0; i < seconds * FPS; i++) await save(calmFrame); };
    await calmFor(CALM_SECONDS.before);
    for (let i = 0; i < GUIDE_SECONDS[id] * FPS; i++) {
      guide.draw(id, i / FPS, false, true);
      context.drawImage(person, 0, 0, 1280, 720);
      context.drawImage(hands, 0, 0, 1280, 720);
      await save(base64());
    }
    await calmFor(CALM_SECONDS.after);
  }, { id, still, FPS, CALM_SECONDS });
  closeSync(file);
  await page.close();
  console.log(`Filmed ${id}`);
}
await browser.close();
