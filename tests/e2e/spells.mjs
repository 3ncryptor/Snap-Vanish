// Tests Doctor Strange's spells: each shows in the meeting, only while he is chosen, and practising stays private.
// Usage: node tests/e2e/spells.mjs <feed folder> [cases]. Cases: fly, shield, butterflies, whip, other-vanish, switched-off, practice.
// Make the feeds first with make-gesture-feeds.mjs.
import { join } from 'node:path';
import { launch, switchOn } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

const [feed, only] = process.argv.slice(2);
/** Each case: the filmed gesture, the settings, and whether the magic belongs in the meeting. */
const CASES = {
  fly: { spell: 'fly', settings: { vanish: 'portal' }, isShown: true },
  shield: { spell: 'shield', settings: { vanish: 'portal' }, isShown: true },
  butterflies: { spell: 'butterflies', settings: { vanish: 'portal' }, isShown: true },
  whip: { spell: 'whip', settings: { vanish: 'portal' }, isShown: true },
  'other-vanish': { spell: 'shield', settings: { vanish: 'dust' }, isShown: false },
  'switched-off': { spell: 'butterflies', settings: { vanish: 'portal', spells: false }, isShown: false },
  practice: { spell: 'shield', settings: { vanish: 'portal', spells: false }, isShown: false, isPractice: true },
};
/** Longer than one round of any filmed gesture, wherever in it the watching starts. */
const WATCH_MS = 16_000;
const GIVE_UP_MS = 26_000;
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };
const cases = only?.split(',') ?? Object.keys(CASES);
setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 58_000 * cases.length).unref();

/** Runs in a page: keeps the most magic seen, as a share of the picture in the colour of that spell. */
const watch = ([selector, spell]) => {
  const source = document.querySelector(selector);
  const isMagic = {
    fly: (r, g, b, y) => y < 12 && r + g + b > 420, // the ceiling of the room is dark, the sky is not
    shield: (r, g, b) => r > 215 && g > 140 && b < 120,
    whip: (r, g, b) => r > 215 && g > 140 && b < 120,
    butterflies: (r, g, b) => b > 150 && b - r > 90,
  }[spell];
  const c = new OffscreenCanvas(320, 180);
  const x = c.getContext('2d', { willReadFrequently: true });
  window.magic = { least: 1, most: 0 };
  setInterval(() => {
    x.drawImage(source, 0, 0, 320, 180);
    const { data } = x.getImageData(0, 0, 320, 180);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (isMagic(data[i], data[i + 1], data[i + 2], Math.floor(i / 1280))) count += 1;
    const share = count / 57_600;
    window.magic = { least: Math.min(window.magic.least, share), most: Math.max(window.magic.most, share) };
  }, 60);
};
const gained = ({ least, most }) => most - least;
const MAGIC_SHOWS = 0.0015;

for (const name of cases) {
  const { spell, settings, isShown, isPractice } = CASES[name];
  const server = await startMeetingServer('/nonexistent');
  const { context, worker, extensionId } = await launch({ port: server.port, video: join(feed, `gesture-${spell}.mjpeg`), audio: join(feed, 'mic.wav') });
  try {
    await worker.evaluate((settings) => chrome.storage.local.set({ settings }), settings);
    const page = await context.newPage();
    page.on('console', (m) => /\[Snap Vanish\]/.test(m.text()) && check(`${name}: no warnings`, false, m.text()));
    await page.goto('https://meet.google.com/abc');
    await page.evaluate(async () => { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true }); const v = document.getElementById('v'); v.srcObject = s; await v.play(); });
    await switchOn(worker);
    const status = () => worker.evaluate(async () => (await Promise.all((await chrome.tabs.query({})).map((t) => chrome.tabs.sendMessage(t.id, { type: 'get-status' }).catch(() => null)))).find(Boolean) ?? null);
    for (const end = Date.now() + 20_000; ; await page.waitForTimeout(80)) {
      const now = await status();
      if (now?.roomReady && now.engine === 'ready') break;
      if (Date.now() > end) throw new Error('The room was never learned');
    }
    let popup;
    if (isPractice) {
      popup = await context.newPage();
      await popup.setViewportSize({ width: 640, height: 600 });
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      await popup.click('#open-settings');
      await popup.click('#lessons label:has-text("Shield")');
      await popup.evaluate(watch, ['#live', spell]);
    }
    await page.evaluate(watch, ['#v', spell]);
    const cast = new Set();
    const phases = new Set();
    const start = Date.now();
    const isMissing = async () => (isShown || isPractice) && !(cast.has(spell) && gained(await (popup ?? page).evaluate(() => window.magic)) > MAGIC_SHOWS);
    const waited = () => Date.now() - start;
    while (waited() < WATCH_MS || (waited() < GIVE_UP_MS && await isMissing())) {
      await page.waitForTimeout(50);
      const now = await status();
      phases.add(now.phase);
      if (now.spell?.progress >= 1) cast.add(now.spell.id);
    }
    const seen = await page.evaluate(() => window.magic);
    const amount = `${(gained(seen) * 100).toFixed(2)}% of the picture`;
    check(`${name}: ${isShown || isPractice ? 'the spell was cast' : 'nothing was cast'}`, isShown || isPractice ? cast.has(spell) : cast.size === 0, [...cast].join(' '));
    check(`${name}: the meeting ${isShown ? 'saw it' : 'saw nothing'}`, gained(seen) > MAGIC_SHOWS === isShown, amount);
    check(`${name}: the person never vanished`, phases.size === 1 && phases.has('present'), [...phases].join(' '));
    if (popup) {
      const shown = await popup.evaluate(() => window.magic);
      check(`${name}: the popup showed it`, gained(shown) > MAGIC_SHOWS, `${(gained(shown) * 100).toFixed(2)}% of the picture`);
    }
  } catch (error) {
    check(`${name}: test ran to the end`, false, error.message);
  } finally {
    await context.close();
    server.close();
  }
}
console.log(failures ? `${failures} failed` : 'All spell checks passed');
process.exit(failures ? 1 : 0);
