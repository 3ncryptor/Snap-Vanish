// A meeting tab that was open before the extension was installed. Usage: node tests/e2e/late-install.mjs
import { chromium } from 'playwright';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXTENSION } from './browser.mjs';
import { startMeetingServer } from './meeting-server.mjs';

setTimeout(() => { console.error('FAIL timed out'); process.exit(1); }, 40_000).unref();
let failures = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) failures += 1; };

const server = await startMeetingServer('/nonexistent');
const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'snap-vanish-profile-')), {
  channel: 'chromium', headless: true, ignoreHTTPSErrors: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--enable-unsafe-extension-debugging', `--host-resolver-rules=MAP * 127.0.0.1:${server.port}`, '--ignore-certificate-errors'],
});
try {
  const page = await context.newPage();
  await page.goto('https://meet.google.com/abc-defg-hij');
  const browser = await context.browser().newBrowserCDPSession();
  const { id } = await browser.send('Extensions.loadUnpacked', { path: EXTENSION });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  const title = (text) => popup.waitForFunction((t) => document.getElementById('status').textContent === t, text, { timeout: 4000 }).then(() => true, () => false);

  check('the popup asks to reload the tab', await title('Reload this meeting'), `${await popup.textContent('#status')} / ${await popup.textContent('#hint')}`);
  check('the button offers it', (await popup.textContent('#snap-label')) === 'Reload tab' && !(await popup.isDisabled('#snap')));
  check('no shortcut beside it', !(await popup.isVisible('#shortcut')));
  const width = await popup.evaluate(() => document.documentElement.scrollWidth);
  check('the words fit', width <= Math.max(640, popup.viewportSize().width), `${width}`);
  if (process.argv[2]) { await popup.setViewportSize({ width: 640, height: 513 }); await popup.screenshot({ path: process.argv[2] }); }
  if (failures === 0) {
    await popup.click('#snap');
    check('one press reloads it and switches it on', await title('Waiting for your camera'), await popup.textContent('#status'));
    check('the switch shows on, and works', (await popup.isChecked('#enabled')) && !(await popup.isDisabled('#enabled')));
    await popup.click('label.switch');
    check('it switches off again', await title('Off'));
  }
} finally {
  await context.close();
}
process.exit(failures ? 1 : 0);
