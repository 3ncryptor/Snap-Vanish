import * as ort from 'onnxruntime-web/wasm';
import type { FillImage } from '../shared/protocol';
import { paintRoom, type PaintModel } from './paint';

ort.env.wasm.wasmPaths = { wasm: new URL('wasm/ort-wasm-simd-threaded.wasm', location.href).href };
ort.env.wasm.numThreads = 1;

let session: Promise<ort.InferenceSession> | undefined;
const sessionOnce = (): Promise<ort.InferenceSession> =>
  (session ??= ort.InferenceSession.create(new URL('models/migan.onnx', location.href).href, { executionProviders: ['wasm'] }));

const migan: PaintModel = async (image, mask, width, height) => {
  const { result } = await (await sessionOnce()).run({
    image: new ort.Tensor('uint8', image, [1, 3, height, width]),
    mask: new ort.Tensor('uint8', mask, [1, 1, height, width]),
  });
  return result.data as Uint8Array;
};

const post = self.postMessage.bind(self) as (message: unknown, transfer?: Transferable[]) => void;

self.onmessage = async ({ data }: MessageEvent<FillImage>) => {
  try {
    const image = await paintRoom(data, migan);
    post({ image }, [image.rgba.buffer]);
  } catch (error) {
    post({ error: String(error) });
  }
};
