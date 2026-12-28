import { build } from 'esbuild';
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';

/** SNAP_VANISH_DIR builds somewhere else, so tests can try a build without touching dist. */
const OUT = process.env.SNAP_VANISH_DIR ?? 'dist/snap-vanish';
const TELEMETRY_URL = 'https://odml.pa.googleapis.com/v1/log';

/** MediaPipe reports usage to Google. The extension's CSP blocks that; this also removes the address. */
const stripTelemetry = {
  name: 'strip-telemetry',
  setup(b) {
    b.onLoad({ filter: /vision_bundle\.mjs$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      if (!source.includes(TELEMETRY_URL)) throw new Error('MediaPipe telemetry URL moved: re-check the library before shipping');
      return { contents: source.replaceAll(TELEMETRY_URL, 'data:,'), loader: 'js' };
    });
  },
};

await rm(OUT, { recursive: true, force: true });
await mkdir(`${OUT}/wasm`, { recursive: true });
const common = { bundle: true, minify: true, target: 'chrome116', legalComments: 'none', logLevel: 'warning' };
const entries = (list) => Object.fromEntries(list.filter(([, file]) => existsSync(file)));
await Promise.all([
  build({ ...common, format: 'iife', outdir: OUT, entryPoints: entries([['page', 'src/page/main.ts'], ['bridge', 'src/bridge.ts'], ['background', 'src/background.ts']]) }),
  build({ ...common, format: 'esm', outdir: OUT, plugins: [stripTelemetry], entryPoints: entries([['engine', 'src/engine/engine.ts'], ['fill-worker', 'src/engine/fill-worker.ts'], ['popup', 'src/popup/popup.ts']]) }),
  cp('static', OUT, { recursive: true }),
  cp('LICENSE', `${OUT}/LICENSE`),
  ...['hand_landmarker.task', 'selfie_multiclass.tflite', 'selfie_segmenter.tflite', 'migan.onnx'].map((f) => cp(`models/${f}`, `${OUT}/models/${f}`)),
  ...['vision_wasm_internal.js', 'vision_wasm_internal.wasm'].map((f) => cp(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `${OUT}/wasm/${f}`)),
  cp('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', `${OUT}/wasm/ort-wasm-simd-threaded.wasm`),
]);
console.log(`Built ${OUT}`);
