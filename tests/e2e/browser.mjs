import { chromium } from 'playwright';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** Does what the popup's switch does, for every open meeting. */
export const switchOn = (worker) => worker.evaluate(async () => {
  for (const { id } of await chrome.tabs.query({})) {
    if (!(await chrome.tabs.sendMessage(id, { type: 'find-meeting' }).catch(() => undefined))) continue;
    await chrome.storage.session.set({ [`on:${id}`]: { code: null } });
    await chrome.tabs.sendMessage(id, { type: 'power', isOn: true }).catch(() => undefined);
  }
});

export const EXTENSION = resolve(process.env.SNAP_VANISH_DIR ?? 'dist/snap-vanish');

/** Chromium with the extension loaded and every meeting hostname pointed at the local test server. */
export async function launch({ port, video, audio, headless = true, graphics = 'metal' }) {
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'snap-vanish-profile-')), {
    channel: 'chromium', headless, ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 },
    permissions: ['camera', 'microphone'],
    args: [
      `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`,
      `--host-resolver-rules=MAP * 127.0.0.1:${port}`, '--ignore-certificate-errors',
      '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--allow-loopback-in-peer-connection', `--use-angle=${graphics}`, '--enable-gpu',
      ...(video ? [`--use-file-for-fake-video-capture=${resolve(video)}`] : []),
      ...(audio ? [`--use-file-for-fake-audio-capture=${resolve(audio)}`] : []),
    ],
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 4000 }).catch(() => undefined));
  if (!worker) {
    await context.close();
    throw new Error('The extension did not load. Check that every file named in manifest.json exists in dist.');
  }
  return { context, worker, extensionId: new URL(worker.url()).host };
}
