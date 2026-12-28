// End-to-end test: a real snap, on a fake webcam, in a page with a meeting site's security headers.
// Usage: node tests/e2e/run.mjs <folder with webcam.mjpeg and mic.wav> [folder for screenshots]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, switchOn } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, shots] = process.argv.slice(2);
const LIMIT_MS = 55_000;
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, LIMIT_MS).unref();
if (shots) mkdirSync(shots, { recursive: true });

const started = Date.now();
const log = (...args) => console.log(((Date.now() - started) / 1000).toFixed(1).padStart(5), ...args);
let failures = 0;
const check = (name, ok, detail = '') => { log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };

const server = await startMeetingServer('/nonexistent');
const { context, worker } = await launch({ port: server.port, video: join(feed, 'webcam.mjpeg'), audio: join(feed, 'mic.wav') });
const outside = [];
context.on('request', (r) => { if (!/^(chrome-extension:|blob:|data:|https:\/\/meet\.google\.com\/)/.test(r.url())) outside.push(r.url()); });

const page = await context.newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|favicon/.test(m.text())) log('console', m.text().slice(0, 300)); });
page.on('pageerror', (e) => check('no page errors', false, e.message));
await worker.evaluate(() => chrome.storage.local.set({ settings: { sensitivity: 0.6, duration: 2.5, direction: 45 } }));
await page.goto('https://meet.google.com/abc');
await switchOn(worker);

const track = await page.evaluate(async () => {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: { noiseSuppression: false, echoCancellation: false, autoGainControl: false } });
  const [a, b] = [new RTCPeerConnection(), new RTCPeerConnection()];
  const gathered = (pc) => new Promise((r) => { pc.onicecandidate = (e) => !e.candidate && r(); });
  const remote = new MediaStream();
  b.ontrack = (e) => remote.addTrack(e.track);
  for (const t of stream.getTracks()) a.addTrack(t, stream);
  const sender = a.getSenders().find((s) => s.track.kind === 'video');
  const offerReady = gathered(a);
  await a.setLocalDescription();
  await offerReady;
  await b.setRemoteDescription(a.localDescription);
  const answerReady = gathered(b);
  await b.setLocalDescription();
  await answerReady;
  await a.setRemoteDescription(b.localDescription);
  const params = sender.getParameters();
  params.encodings[0].maxBitrate = 8e6;
  await sender.setParameters(params);
  document.getElementById('v').srcObject = remote;
  const audio = new AudioContext();
  await audio.resume();
  const analyser = audio.createAnalyser();
  audio.createMediaStreamSource(new MediaStream([stream.getAudioTracks()[0]])).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  window.level = () => { analyser.getFloatTimeDomainData(samples); return Math.hypot(...samples) / Math.sqrt(samples.length); };
  window.stream = stream;
  window.grab = () => { const v = document.getElementById('v'); const c = new OffscreenCanvas(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0); return c; };
  // Mean colour of the face, which only the person's picture has.
  window.face = () => { const c = grab(); const d = c.getContext('2d').getImageData(c.width * 0.5, c.height * 0.45, c.width * 0.04, c.height * 0.05).data; let s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map((v) => Math.round((v * 4) / d.length)); };
  const [camera] = stream.getVideoTracks();
  return { label: camera.label, settings: camera.getSettings(), kind: camera.kind };
});
check('track looks like the real camera', Boolean(track.settings.deviceId) && track.settings.width === 1280, `"${track.label}"`);

await page.waitForFunction(() => document.getElementById('v').videoWidth >= 1280, null, { timeout: 15000 }).then(() => check('remote participant receives 1280 wide video', true), () => check('remote participant receives 1280 wide video', false));

const status = () => worker.evaluate(async () => {
  const tabs = await chrome.tabs.query({});
  return (await Promise.all(tabs.map((t) => chrome.tabs.sendMessage(t.id, { type: 'get-status' }).catch(() => null)))).find(Boolean) ?? null;
});
const shot = async (name) => {
  if (!shots) return;
  const bytes = await page.evaluate(async () => [...new Uint8Array(await (await grab().convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer())]);
  writeFileSync(join(shots, `${name}.jpg`), Buffer.from(bytes));
};
const until = async (name, test, seconds) => {
  const end = Date.now() + seconds * 1000;
  let last;
  while (Date.now() < end) { last = await status(); if (last && test(last)) { check(name, true); return last; } await page.waitForTimeout(40); }
  check(name, false, JSON.stringify(last));
  throw new Error(`Gave up waiting: ${name}`);
};
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

try {
  await until('AI loads and the room is painted', (s) => s.roomReady && s.engine === 'ready', 20);
  await until('the person is on screen', (s) => s.phase === 'present', 15);
  check('microphone is heard', (await status()).canHear);
  const before = await page.evaluate(() => ({ face: face(), level: level() }));
  await shot('1-present');
  await until('a real snap makes the person vanish', (s) => s.phase === 'vanishing', 15);
  const quiet = await page.waitForFunction(() => level() < 0.0005, null, { timeout: 1000 }).then(() => true, () => false);
  check('microphone goes silent at once', quiet && before.level > 0.01, `level was ${before.level.toFixed(3)}`);
  for (const [i, wait] of [200, 350, 350, 350].entries()) { await page.waitForTimeout(wait); await shot(`2-dust-${i}`); }
  await until('the person is gone', (s) => s.phase === 'vanished', 5);
  await page.waitForTimeout(500);
  const gone = await page.evaluate(() => ({ face: face(), level: level(), enabled: stream.getAudioTracks()[0].enabled }));
  await shot('3-empty');
  check('the face is no longer in the picture', distance(before.face, gone.face) > 40, `${before.face} -> ${gone.face}`);
  check('the site still thinks its mic is on', gone.enabled === true && gone.level < 0.0005);
  check('toolbar badge says GONE', (await worker.evaluate(async () => { const tabs = await chrome.tabs.query({}); return Promise.all(tabs.map((t) => chrome.action.getBadgeText({ tabId: t.id }))); })).includes('GONE'));
  await until('a second real snap brings the person back', (s) => s.phase === 'returning', 15);
  await page.waitForTimeout(1300);
  await shot('4-returning');
  await until('the person is back', (s) => s.phase === 'present', 5);
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ face: face(), level: level() }));
  await shot('5-back');
  check('the face is back', distance(before.face, after.face) < 12, `${before.face} -> ${after.face}`);
  check('microphone is back', after.level > 0.01, after.level.toFixed(3));
  const fps = await page.evaluate(async () => { const v = document.getElementById('v'); const a = v.getVideoPlaybackQuality().totalVideoFrames; await new Promise((r) => setTimeout(r, 1500)); return (v.getVideoPlaybackQuality().totalVideoFrames - a) / 1.5; });
  check('frame rate holds up', fps > 24, `${fps.toFixed(0)} fps`);
  await page.evaluate(() => stream.getTracks().forEach((t) => t.stop()));
  await page.waitForTimeout(300);
  check('stopping the call releases everything', (await status()) === null);
  check('nothing was sent outside the browser', outside.length === 0, outside.join(' '));
} catch (error) {
  await shot('error');
  check('test ran to the end', false, error.message);
} finally {
  await context.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'All end-to-end checks passed');
process.exit(failures ? 1 : 0);
