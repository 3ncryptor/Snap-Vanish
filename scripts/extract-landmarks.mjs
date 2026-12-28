// Runs the real hand tracker over a folder of frames and saves the landmarks as a test fixture.
// Usage: node scripts/extract-landmarks.mjs <framesRoot> <clip> [clip...]
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startMeetingServer } from '../tests/e2e/meeting-server.mjs';
import { launch } from '../tests/e2e/browser.mjs';

setTimeout(() => { console.error("Timed out"); process.exit(1); }, 60_000).unref();
const [root, ...clips] = process.argv.slice(2);
const FPS = 30;
const server = await startMeetingServer(root);
const { context, extensionId } = await launch({ port: server.port });
try {
  await Promise.all(clips.map(async (clip) => {
    const page = await context.newPage();
    page.on('console', (m) => m.type() === 'error' && console.log(clip, m.text().slice(0, 300)));
    await page.goto('https://meet.google.com/test');
    const files = readdirSync(join(root, clip)).sort();
    const frames = await page.evaluate(async ({ clip, files, extensionId }) => {
      const frame = document.createElement('iframe');
      frame.src = `chrome-extension://${extensionId}/engine.html`;
      const loaded = new Promise((r) => (frame.onload = r));
      document.body.append(frame);
      await loaded;
      const { port1, port2 } = new MessageChannel();
      const next = () => new Promise((r) => (port1.onmessage = (e) => r(e.data)));
      const ready = next();
      frame.contentWindow.postMessage('snap-vanish:engine-port', '*', [port2]);
      const first = await ready;
      if (first.kind !== 'ready') throw new Error(JSON.stringify(first));
      const out = [];
      for (const [id, file] of files.entries()) {
        const bitmap = await createImageBitmap(await (await fetch(`/files/${clip}/${file}`)).blob());
        const reply = next();
        const start = performance.now();
        port1.postMessage({ id, call: 'hands', payload: { bitmap } }, [bitmap]);
        const { kind, payload, error } = await reply;
        if (kind !== 'result') throw new Error(error);
        out.push({ ms: performance.now() - start, hands: payload.hands.map((h) => ({ x: +h.x.toFixed(3), y: +h.y.toFixed(3), points: [...h.points].map((v) => +v.toFixed(4)) })) });
      }
      return out;
    }, { clip, files, extensionId });
    const times = frames.map((f) => f.ms).sort((a, b) => a - b);
    console.log(clip, frames.length, 'frames,', frames.filter((f) => f.hands.length).length, 'with a hand, median', times[times.length >> 1].toFixed(1), 'ms');
    writeFileSync(`tests/fixtures/${clip}.json`, JSON.stringify({ fps: FPS, frames: frames.map((f) => f.hands) }));
  }));
} finally {
  await context.close();
  server.close();
}
