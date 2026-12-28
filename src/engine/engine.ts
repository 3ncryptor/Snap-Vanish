import { FilesetResolver, HandLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import { isSoftwareGraphics } from '../shared/graphics';
import { ENGINE_PORT, type EngineMessage, type EngineRequest, type FillImage, type Hand, type MaskResult } from '../shared/protocol';
import { isMeetingOrigin } from '../shared/sites';
import { packPersonMask } from './mask';

type Delegate = 'GPU' | 'CPU';

interface Models {
  readonly segmenter: ImageSegmenter;
  /** A smaller model that confirms the blobs the detailed one finds. */
  readonly voter: ImageSegmenter;
  readonly hands: HandLandmarker;
}

const asset = (path: string): string => new URL(path, location.href).href;

async function loadModels(delegate: Delegate): Promise<Models> {
  const fileset = {
    ...(await FilesetResolver.forVisionTasks(asset('wasm'))),
    wasmLoaderPath: asset('wasm/vision_wasm_internal.js'),
    wasmBinaryPath: asset('wasm/vision_wasm_internal.wasm'),
  };
  const openSegmenter = (model: string): Promise<ImageSegmenter> =>
    ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: asset(`models/${model}`), delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  const segmenter = await openSegmenter('selfie_multiclass.tflite');
  const voter = await openSegmenter('selfie_segmenter.tflite');
  const hands = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: asset('models/hand_landmarker.task'), delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.35,
    minHandPresenceConfidence: 0.4,
    minTrackingConfidence: 0.4,
  });
  const models = { segmenter, voter, hands };
  warmUp(models);
  return models;
}

/** The first run compiles GPU programs, which can take seconds. Do it before saying we are ready. */
function warmUp(models: Models): void {
  const canvas = new OffscreenCanvas(320, 180);
  canvas.getContext('2d')?.fillRect(0, 0, canvas.width, canvas.height);
  for (const run of [segment, findHands]) {
    const bitmap = canvas.transferToImageBitmap();
    run(models, bitmap);
    bitmap.close();
    canvas.getContext('2d')?.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function hasGraphicsChip(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  const isReal = !isSoftwareGraphics(gl);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return isReal;
}

async function loadModelsWithFallback(): Promise<Models> {
  if (!hasGraphicsChip()) return loadModels('CPU');
  try {
    return await loadModels('GPU');
  } catch (error) {
    console.warn('[Snap Vanish] GPU unavailable, using CPU', error);
    return loadModels('CPU');
  }
}

/** Runs the room-fill model in a worker so it never holds up hand tracking. */
class FillWorker {
  private readonly worker = new Worker(asset('fill-worker.js'), { type: 'module' });
  private queue: Promise<unknown> = Promise.resolve();

  run(image: FillImage): Promise<FillImage> {
    const result = this.queue.then(() => this.post(image));
    this.queue = result.catch(() => undefined);
    return result;
  }

  private post(image: FillImage): Promise<FillImage> {
    return new Promise((resolve, reject) => {
      this.worker.onmessage = ({ data }: MessageEvent<{ image?: FillImage; error?: string }>) =>
        data.image ? resolve(data.image) : reject(new Error(data.error));
      this.worker.onerror = (event) => reject(new Error(event.message || 'Room fill worker failed'));
      this.worker.postMessage(image, [image.rgba.buffer]);
    });
  }
}

/** MediaPipe needs strictly increasing timestamps. */
let lastTimestamp = 0;
const nextTimestamp = (): number => (lastTimestamp = Math.max(lastTimestamp + 1, Math.round(performance.now())));

interface Confidence {
  readonly width: number;
  readonly height: number;
  readonly values: Float32Array;
}

/** Reads a model's first mask: background for the detailed model, person for the voter. */
function firstMask(segmenter: ImageSegmenter, bitmap: ImageBitmap): Confidence {
  const result = segmenter.segmentForVideo(bitmap, nextTimestamp());
  try {
    const mask = result.confidenceMasks?.[0];
    if (!mask) throw new Error('Segmenter returned no mask');
    return { width: mask.width, height: mask.height, values: mask.getAsFloat32Array().slice() };
  } finally {
    result.close();
  }
}

const VOTE_EVERY_MS = 250;
let lastVote: (Confidence & { time: number }) | undefined;

function segment({ segmenter, voter }: Models, bitmap: ImageBitmap): MaskResult {
  const { width, height, values } = firstMask(segmenter, bitmap);
  const now = performance.now();
  if (!lastVote || now - lastVote.time > VOTE_EVERY_MS || lastVote.width !== width || lastVote.height !== height) {
    lastVote = { ...firstMask(voter, bitmap), time: now };
  }
  return { width, height, data: packPersonMask(values, lastVote.values, width, height) };
}

function findHands({ hands }: Models, bitmap: ImageBitmap): { hands: Hand[] } {
  const { worldLandmarks, landmarks } = hands.detectForVideo(bitmap, nextTimestamp());
  return {
    hands: worldLandmarks.map((points, i) => ({
      points: Float32Array.from(points.flatMap((p) => [p.x, p.y, p.z])),
      image: Float32Array.from(landmarks[i].flatMap((p) => [p.x, p.y])),
      x: landmarks[i][0].x,
      y: landmarks[i][0].y,
    })),
  };
}

async function serve(port: MessagePort): Promise<void> {
  const send = (message: EngineMessage, transfer: Transferable[] = []): void => port.postMessage(message, transfer);
  try {
    const models = await modelsOnce();
    const answer = async (request: EngineRequest): Promise<[unknown, Transferable[]]> => {
      if (request.call === 'fill') {
        const image = await fillOnce().run(request.payload);
        return [image, [image.rgba.buffer]];
      }
      const { bitmap } = request.payload;
      try {
        if (request.call === 'hands') return [findHands(models, bitmap), []];
        const mask = segment(models, bitmap);
        return [mask, [mask.data.buffer]];
      } finally {
        bitmap.close();
      }
    };
    port.onmessage = async ({ data }: MessageEvent<EngineRequest>) => {
      try {
        const [payload, transfer] = await answer(data);
        send({ kind: 'result', id: data.id, payload }, transfer);
      } catch (error) {
        send({ kind: 'error', id: data.id, error: String(error) });
      }
    };
    send({ kind: 'ready' });
  } catch (error) {
    send({ kind: 'failed', error: String(error) });
  }
}

let models: Promise<Models> | undefined;
const modelsOnce = (): Promise<Models> => (models ??= loadModelsWithFallback());
let fill: FillWorker | undefined;
const fillOnce = (): FillWorker => (fill ??= new FillWorker());

window.addEventListener('message', (event) => {
  if (event.source !== window.parent || !isMeetingOrigin(event.origin)) return;
  if (event.data !== ENGINE_PORT || !event.ports[0]) return;
  void serve(event.ports[0]);
});
