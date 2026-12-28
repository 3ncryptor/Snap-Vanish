// Tests that a gesture practised in the popup never reaches the meeting. Usage: node tests/e2e/practice.mjs <feed folder> [screenshot file]
import { join } from 'node:path';
import { launch } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, shot] = process.argv.slice(2);
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 58_000).unref();
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };
const server = await startMeetingServer('/nonexistent');
const { context, worker, extensionId } = await launch({ port: server.port, video: join(feed, 'gesture-portal.mjpeg'), audio: join(feed, 'mic.wav') });
try {
  // Its gesture is switched off for meetings, and practising must work all the same.
  await worker.evaluate(() => chrome.storage.local.set({ settings: { vanish: 'portal', gestures: { portal: false } } }));
  const page = await context.newPage();
  await page.goto('https://meet.google.com/abc');
  await page.evaluate(async () => { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true }); const v = document.getElementById('v'); v.srcObject = s; await v.play(); });
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 640, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.click('label.switch');
  await popup.click('#open-settings');
  // Left edge of the picture: neither hands nor the person are ever there, but the ring's glow and room are.
  const watch = (selector) => {
    const source = document.querySelector(selector);
    window.warmest = 0;
    window.furthest = 0;
    setInterval(() => {
      const c = new OffscreenCanvas(64, 36); const x = c.getContext('2d'); x.drawImage(source, 0, 0, 64, 36);
      const d = x.getImageData(40, 0, 8, 5).data; let warm = 0;
      for (let i = 0; i < d.length; i += 4) warm += Math.max(0, d[i] - d[i + 2]) * 4 / d.length;
      window.warmest = Math.max(window.warmest, warm);
      window.furthest = Math.max(window.furthest, Number(document.getElementById('meter')?.getAttribute('aria-valuenow') ?? 0));
    }, 60);
  };
  await popup.waitForFunction(() => document.getElementById('status').textContent === 'Ready', null, { timeout: 20_000 });
  await page.evaluate(watch, '#v');
  await popup.evaluate(watch, '#live');
  const phases = new Set();
  const played = await (async () => {
    for (const end = Date.now() + 18_000; Date.now() < end; await popup.waitForTimeout(80)) {
      const status = await worker.evaluate(async () => (await Promise.all((await chrome.tabs.query({})).map((t) => chrome.tabs.sendMessage(t.id, { type: 'get-status' }).catch(() => null)))).find(Boolean));
      phases.add(status.phase);
      if (status.isRehearsing) return true;
    }
    return false;
  })();
  check('the gesture plays the vanish in the popup', played);
  await popup.waitForTimeout(1700);
  if (shot) await popup.locator('body').screenshot({ path: shot });
  check('the meter followed the hand', (await popup.evaluate(() => furthest)) === 100);
  await popup.waitForTimeout(1500);
  const [inPopup, inMeeting] = [await popup.evaluate(() => warmest), await page.evaluate(() => warmest)];
  check('the meeting saw no sparks and no portal', inMeeting < 25 && inPopup > inMeeting + 12, `popup ${inPopup.toFixed(0)}, meeting ${inMeeting.toFixed(0)}`);
  check('the person never left the meeting', phases.size === 1 && phases.has('present'), [...phases].join(' '));
} catch (error) {
  check('test ran to the end', false, error.message);
} finally {
  await context.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'All practice checks passed');
process.exit(failures ? 1 : 0);
