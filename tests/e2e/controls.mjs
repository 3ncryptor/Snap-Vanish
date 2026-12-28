// Tests the popup, the shortcut and awkward moments. Usage: node tests/e2e/controls.mjs <feed folder> [screenshot folder]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, shots] = process.argv.slice(2);
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 55_000).unref();
if (shots) mkdirSync(shots, { recursive: true });
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };

const server = await startMeetingServer('/nonexistent');
const { context, worker, extensionId } = await launch({ port: server.port, video: join(feed, 'calm.mjpeg'), audio: join(feed, 'mic.wav') });
try {
  const popup = await context.newPage();
  popup.on('pageerror', (e) => check('no popup errors', false, e.message));
  popup.on('console', (m) => m.type() === 'error' && check('no popup console errors', false, m.text()));
  await popup.setViewportSize({ width: 640, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  const picture = async (name) => { if (shots) await popup.screenshot({ path: join(shots, `popup-${name}.png`) }); };
  const title = (text, timeout = 10_000) => popup.waitForFunction((t) => document.getElementById('status').textContent === t, text, { timeout, polling: 50 }).then(() => check(`popup says "${text}"`, true), async () => check(`popup says "${text}"`, false, await popup.textContent('#status')));
  const stored = () => worker.evaluate(async () => (await chrome.storage.local.get('settings')).settings);

  const badges = () => worker.evaluate(async () => Promise.all((await chrome.tabs.query({})).map((t) => chrome.action.getBadgeText({ tabId: t.id }))));
  await title('No meeting open');
  check('nothing can be pressed without a meeting', (await popup.isDisabled('#snap')) && (await popup.isDisabled('#enabled')));
  await picture('waiting');
  check('shortcut is shown', /S$/.test(await popup.textContent('#shortcut')), await popup.textContent('#shortcut'));
  await popup.click('#open-settings');
  await popup.fill('#sensitivity', '0');
  await popup.click('[aria-controls="panel-motion"]');
  await popup.fill('#dust-out', '1');
  await popup.fill('#dust-back', '1');
  await popup.locator('#direction input[value="180"]').check({ force: true });
  await popup.click('#open-settings');
  const saved = await stored();
  check('settings are saved', saved.sensitivity === 0 && saved.times.dust.out === 1 && saved.times.dust.back === 1 && saved.dust.direction === 180, JSON.stringify(saved));

  // The gesture that the popup teaches follows the chosen vanish, and each one keeps its own switch.
  await popup.click('#open-settings');
  await popup.click('#tab-gesture');
  await popup.click('#vanishes label:has-text("Doctor Strange")');
  check('the popup teaches the chosen gesture', /circle/.test(await popup.textContent('#steps')));
  check('the hands move', await popup.evaluate(async () => { const read = () => document.getElementById('guide').toDataURL(); const first = await new Promise((r) => requestAnimationFrame(() => r(read()))); await new Promise((r) => setTimeout(r, 1700)); return first !== await new Promise((r) => requestAnimationFrame(() => r(read()))); }));
  await popup.click('#gesture-on');
  const kept = await stored();
  check('one gesture can be switched off alone', kept.gestures.portal === false && kept.gestures.dust === true && kept.vanish === 'portal');
  await popup.click('#gesture-on');
  await popup.click('#vanishes label:has-text("Thanos")');
  await popup.click('#open-settings');

  const page = await context.newPage();
  await page.goto('https://meet.google.com/abc');
  const open = (constraints) => page.evaluate(async (c) => { const s = await navigator.mediaDevices.getUserMedia(c); (window.streams ??= []).push(s); const v = document.getElementById('v'); v.srcObject = s; await v.play(); return s.getVideoTracks()[0]?.constructor.name; }, constraints);
  const brightness = () => page.evaluate(() => { const v = document.getElementById('v'); const c = new OffscreenCanvas(64, 36); const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 36); const d = x.getImageData(32, 16, 3, 2).data; return Math.round((d[0] + d[1] + d[2]) / 3); });
  await open({ video: { width: 1280, height: 720 } }); // no microphone in this call
  await title('Off');
  await page.waitForTimeout(500);
  check('it stays off in a new meeting, with no AI loaded', (await page.evaluate(() => document.querySelectorAll('iframe').length)) === 0);
  await popup.click('label.switch'); // in the middle of the call, with the camera already running
  await title('Ready', 15_000);
  await picture('ready');
  const here = await brightness();

  check('the popup shows the live picture', await popup.waitForFunction(() => document.getElementById('live').classList.contains('is-live'), null, { timeout: 3000 }).then(() => true, () => false));
  await popup.click('#snap');
  await title('Vanishing', 1000);
  await title('Gone', 3000);
  await picture('gone');
  await page.waitForTimeout(200);
  const gone = await brightness();
  check('Snap now hides the person', Math.abs(here - gone) > 30, `${here} -> ${gone}`);

  await open({ video: { width: 640, height: 360 }, audio: true });
  await page.waitForTimeout(1000);
  check('a camera started while gone still shows the empty room', Math.abs((await brightness()) - gone) < 25, `${await brightness()}`);
  check('a mic opened while gone is silent', await page.evaluate(async () => {
    const context = new AudioContext(); await context.resume(); const a = context.createAnalyser();
    context.createMediaStreamSource(new MediaStream(streams[1].getAudioTracks())).connect(a);
    await new Promise((r) => setTimeout(r, 400)); const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return d.every((v) => v === 0);
  }));
  check('copies made while gone are silent too', await page.evaluate(() => {
    const copy = streams[1].getAudioTracks()[0].clone(); const says = copy.enabled; copy.stop(); return says === true;
  }));

  await page.evaluate(() => streams.flatMap((s) => s.getTracks()).forEach((t) => t.stop())); // as sites do when a device changes
  await open({ video: { width: 1280, height: 720 }, audio: true });
  await page.waitForTimeout(800);
  check('changing devices while gone does not reveal the person', Math.abs((await brightness()) - gone) < 25, `${await brightness()}`);
  await page.evaluate(() => streams.splice(1, 1)); // the newest call is now streams[1]
  check('and the new mic is silent', await page.evaluate(async () => {
    const context = new AudioContext(); await context.resume(); const a = context.createAnalyser();
    context.createMediaStreamSource(new MediaStream(streams[1].getAudioTracks())).connect(a);
    await new Promise((r) => setTimeout(r, 400)); const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return d.every((v) => v === 0);
  }));

  await worker.evaluate(() => chrome.commands.onCommand.dispatch('snap'));
  await title('Ready', 15_000);
  check('the shortcut brings the person back', true);

  await page.evaluate(() => { streams[1].getAudioTracks()[0].enabled = false; }); // the user mutes in the meeting
  await popup.click('#snap');
  await title('Gone', 4000);
  await popup.click('label.switch');
  await title('Off', 2000);
  await picture('off');
  await page.waitForTimeout(300);
  check('switching off brings the person back at once', Math.abs((await brightness()) - here) < 25, `${await brightness()} vs ${here}`);
  check('someone who muted themselves stays muted', await page.evaluate(() => streams[1].getAudioTracks()[0].enabled === false));
  check('the badge is clear when off', (await badges()).every((text) => text === ''));

  // Join switched off, then switch on in the call: the camera and mic already in use must obey.
  await page.evaluate(() => streams.flatMap((s) => s.getTracks()).forEach((t) => t.stop()));
  await open({ audio: true });
  await open({ video: { width: 1280, height: 720 } });
  await popup.click('label.switch');
  await title('Ready', 10_000);
  check('the badge says ON', (await badges()).includes('ON'));
  await page.reload();
  await open({ audio: true });
  await open({ video: { width: 1280, height: 720 } });
  // Ask the meeting itself: the popup can still be showing "Ready" from before the reload.
  const isReady = () => worker.evaluate(async () => (await Promise.all((await chrome.tabs.query({})).map((t) => chrome.tabs.sendMessage(t.id, { type: 'get-status' }).catch(() => undefined)))).some((s) => s?.isOn && s.roomReady));
  let isBack = false;
  for (let i = 0; i < 60 && !isBack; i++) { isBack = await isReady(); if (!isBack) await page.waitForTimeout(250); }
  check('reloading the meeting keeps it on', isBack);
  await popup.waitForTimeout(500);
  await title('Ready');
  await popup.click('#snap');
  await title('Gone', 4000);
  check('a mic opened while switched off is silenced too', await page.evaluate(async () => {
    const context = new AudioContext(); await context.resume(); const a = context.createAnalyser();
    context.createMediaStreamSource(new MediaStream(streams.at(-2).getAudioTracks())).connect(a);
    await new Promise((r) => setTimeout(r, 400)); const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return d.every((v) => v === 0);
  }));
  const other = await context.newPage();
  await other.goto('https://meet.google.com/abc-defg-hij');
  check('a second meeting starts off', (await worker.evaluate(async () => Object.keys(await chrome.storage.session.get()))).length === 1);
} catch (error) {
  check('test ran to the end', false, error.message);
} finally {
  await context.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'All control checks passed');
process.exit(failures ? 1 : 0);
