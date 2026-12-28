// Tests that every look plays in the popup and never in the meeting. Usage: node tests/e2e/customise.mjs <feed folder> [screenshot folder]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, shots] = process.argv.slice(2);
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 58_000).unref();
if (shots) mkdirSync(shots, { recursive: true });
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };

const server = await startMeetingServer('/nonexistent');
const { context, extensionId } = await launch({ port: server.port, video: join(feed, 'calm.mjpeg'), audio: join(feed, 'mic.wav') });
try {
  const page = await context.newPage();
  await page.goto('https://meet.google.com/abc');
  await page.evaluate(async () => { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true }); const v = document.getElementById('v'); v.srcObject = s; await v.play(); });
  const popup = await context.newPage();
  popup.on('pageerror', (e) => check('no popup errors', false, e.message));
  popup.on('console', (m) => m.type() === 'error' && check('no popup console errors', false, m.text()));
  await popup.setViewportSize({ width: 640, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  const title = (text, timeout = 15_000) => popup.waitForFunction((t) => document.getElementById('status').textContent === t, text, { timeout, polling: 30 });
  const picture = async (name) => { if (shots) await popup.locator('body').screenshot({ path: join(shots, `v-${name}.png`) }); };
  await popup.click('label.switch');
  await title('Ready');
  await popup.waitForTimeout(700);
  await picture('ready');
  await popup.click('#open-settings');
  await popup.click('#tab-look');
  await popup.waitForTimeout(400);
  await picture('look');
  const height = await popup.evaluate(() => document.body.scrollHeight);
  check('the open popup fits in the 600 pixels Chrome allows', height <= 600, `${height}`);

  // How far the area around the person is from its first picture, in the popup and in the meeting.
  const watch = (selector) => {
    const source = document.querySelector(selector);
    const read = () => { const c = new OffscreenCanvas(64, 36); const x = c.getContext('2d'); x.drawImage(source, 0, 0, 64, 36); return x.getImageData(26, 10, 14, 24).data; };
    const first = read();
    window.changes = [];
    setInterval(() => { const now = read(); changes.push(now.reduce((sum, value, i) => sum + Math.abs(value - first[i]), 0) / now.length); }, 60);
  };
  await popup.evaluate(watch, '#live');
  await page.evaluate(watch, '#v');
  const now = () => popup.evaluate(() => changes.at(-1));

  // Each look is chosen while the one before is still playing, so each has to start over cleanly.
  for (const [name, seconds] of [['Endgame', 3], ['Embers', 3.5], ['Gold leaf', 4], ['Sandstorm', 2], ['Snowfall', 4], ['Shatter', 1.5]]) {
    await popup.click(`#presets label:has-text("${name}")`);
    await popup.waitForTimeout(260 + 200);
    const start = await now();
    await popup.waitForTimeout(seconds * 1000 * 0.42 - 200);
    await picture(name.replace(' ', ''));
    await popup.waitForTimeout(seconds * 1000 * 0.3);
    const later = await now();
    check(`${name} starts with the person there, then takes them away`, start < 14 && later > start + 8, `${start.toFixed(1)} -> ${later.toFixed(1)}`);
  }
  await title('Ready', 8000);
  await popup.waitForTimeout(300);
  check('the person is back when the preview ends', (await now()) < 6, `${(await now()).toFixed(1)}`);
  await popup.click('[aria-controls="panel-motion"]');
  await popup.click('#reset');
  await popup.waitForTimeout(1400);
  await picture('motion');
  for (let i = 0; i < 3; i++) await popup.click('#surprise');
  await popup.waitForTimeout(1400);
  await picture('surprise');
  // Every movie vanish plays in the popup too, and no screen is taller than Chrome allows.
  for (const [who, seconds] of [['Doctor Strange', 4], ['Harry Potter', 3.5], ['Homer Simpson', 5], ['Ant-Man', 2.5]]) {
    await popup.click('#tab-look');
    await popup.click(`#vanishes label:has-text("${who}")`);
    await popup.waitForTimeout(260 + seconds * 1000 * 0.55);
    check(`${who} plays in the popup`, (await now()) > 8, `${(await now()).toFixed(1)}`);
    await picture(who.split(' ')[0]);
    await popup.click('#tab-gesture');
    const tall = await popup.evaluate(() => document.body.scrollHeight);
    check(`${who} fits`, tall <= 600, `${tall}`);
  }
  const meeting = await page.evaluate(() => Math.max(...changes));
  check('the meeting never saw a preview', meeting < 6, `most change ${meeting.toFixed(1)}`);
} catch (error) {
  check('test ran to the end', false, error.message);
} finally {
  await context.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'All customise checks passed');
process.exit(failures ? 1 : 0);
