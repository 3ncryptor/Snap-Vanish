// Tests that each movie gesture, seen by the camera, plays its own vanish and return in the meeting.
// Usage: node tests/e2e/gestures.mjs <feed folder> [vanish ids] [screenshot folder]. Make the feeds first with make-gesture-feeds.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, switchOn } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, only, shots] = process.argv.slice(2);
const ids = only?.split(',') ?? ['portal', 'floo', 'hedge', 'shrink'];
if (shots) mkdirSync(shots, { recursive: true });
const SECONDS = 2;
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 58_000 * ids.length).unref();

for (const id of ids) {
  const server = await startMeetingServer('/nonexistent');
  const { context, worker } = await launch({ port: server.port, video: join(feed, `gesture-${id}.mjpeg`), audio: join(feed, 'mic.wav') });
  try {
    // The chosen vanish is another one, so only the gesture itself can bring up the right effect.
    await worker.evaluate(async ([id, s]) => chrome.storage.local.set({ settings: { vanish: 'dust', times: { [id]: { out: s, back: s } } } }), [id, SECONDS]);
    const page = await context.newPage();
    page.on('pageerror', (e) => check('no page errors', false, e.message));
    page.on('console', (m) => /\[Snap Vanish\]/.test(m.text()) && check('no warnings', false, m.text()));
    await page.goto('https://meet.google.com/abc');
    await switchOn(worker);
    await page.evaluate(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true });
      const v = document.getElementById('v'); v.srcObject = stream; await v.play();
      window.grab = async () => { const c = new OffscreenCanvas(640, 360); c.getContext('2d').drawImage(v, 0, 0, 640, 360); return [...new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.88 })).arrayBuffer())]; };
    });
    const status = () => worker.evaluate(async () => (await Promise.all((await chrome.tabs.query({})).map((t) => chrome.tabs.sendMessage(t.id, { type: 'get-status' }).catch(() => null)))).find(Boolean) ?? null);
    const until = async (name, test, seconds) => {
      const end = Date.now() + seconds * 1000;
      while (Date.now() < end) {
        const now = await status();
        if (now && test(now)) return check(`${id}: ${name}`, true);
        await page.waitForTimeout(40);
      }
      check(`${id}: ${name}`, false, JSON.stringify(await status()));
      throw new Error(`Gave up waiting: ${name}`);
    };
    const shot = async (name) => { if (shots) writeFileSync(join(shots, `${id}-${name}.jpg`), Buffer.from(await page.evaluate(() => grab()))); };
    await until('the room is learned', (s) => s.roomReady && s.engine === 'ready', 20);
    await until('the gesture is under way', (s) => s.gesture.id === id && s.gesture.progress > (id === 'floo' ? 0.2 : 0.55), 16);
    await shot('0');
    await until('the gesture plays its own vanish', (s) => s.phase === 'vanishing' && s.vanish === id, 16);
    for (const [i, wait] of [150, 500, 500].entries()) { await page.waitForTimeout(wait); await shot(`${i + 1}`); }
    await until('the person is gone', (s) => s.phase === 'vanished', 4);
    await shot('4');
    await until('the same gesture brings them back', (s) => s.phase === 'returning' && s.vanish === id, 16);
    await page.waitForTimeout(900);
    await shot('5');
    await until('the person is back', (s) => s.phase === 'present', 4);
  } catch (error) {
    check(`${id}: test ran to the end`, false, error.message);
  } finally {
    await context.close();
    server.close();
  }
}
console.log(failures ? `${failures} failed` : 'All gesture checks passed');
process.exit(failures ? 1 : 0);
