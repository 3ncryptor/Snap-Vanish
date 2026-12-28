import type { EngineCall, EngineCalls, EngineMessage } from '../shared/protocol';
import type { EngineState } from '../shared/status';

const TIMEOUT_MS: Record<EngineCall, number> = { segment: 5000, hands: 5000, fill: 60_000 };
const MAX_STARTS = 3;
/** The first ever start compiles GPU programs, which can take many seconds. */
const LOAD_TIMEOUT_MS = 60_000;

interface Waiting {
  readonly resolve: (payload: never) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** Talks to the AI engine frame, and asks for a new one if it stops answering. */
export class EngineClient {
  private port: MessagePort | undefined;
  private readonly waiting = new Map<number, Waiting>();
  private nextId = 1;
  private starts = 0;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private currentState: EngineState = 'idle';

  constructor(
    private readonly requestEngine: () => void,
    private readonly onState: () => void,
  ) {}

  get state(): EngineState {
    return this.currentState;
  }

  start(): void {
    if (this.currentState === 'loading' || this.currentState === 'ready') return;
    if (this.starts >= MAX_STARTS) return;
    this.starts += 1;
    this.setState('loading');
    this.loadTimer = setTimeout(() => this.lose(new Error('AI engine did not start')), LOAD_TIMEOUT_MS);
    this.requestEngine();
  }

  connect(port: MessagePort): void {
    this.port?.close();
    this.port = port;
    port.onmessage = ({ data }: MessageEvent<EngineMessage>) => this.receive(data);
  }

  call<K extends EngineCall>(call: K, payload: EngineCalls[K]['request'], transfer: Transferable[]): Promise<EngineCalls[K]['response']> {
    const { port } = this;
    if (!port || this.currentState !== 'ready') {
      for (const item of transfer) if (item instanceof ImageBitmap) item.close();
      return Promise.reject(new Error('AI engine is not ready'));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.lose(new Error(`AI engine did not answer (${call})`));
      }, TIMEOUT_MS[call]);
      this.waiting.set(id, { resolve, reject, timer });
      port.postMessage({ id, call, payload }, transfer);
    });
  }

  private receive(message: EngineMessage): void {
    if (message.kind === 'ready') {
      clearTimeout(this.loadTimer);
      this.starts = 0; // the limit is for engines that never work, not for a laptop that sleeps often
      return this.setState('ready');
    }
    if (message.kind === 'failed') {
      console.error('[Snap Vanish] AI engine failed to load:', message.error);
      return this.lose(new Error(message.error));
    }
    const entry = this.waiting.get(message.id);
    if (!entry) return;
    this.waiting.delete(message.id);
    clearTimeout(entry.timer);
    if (message.kind === 'result') entry.resolve(message.payload as never);
    else entry.reject(new Error(message.error));
  }

  private lose(error: Error): void {
    clearTimeout(this.loadTimer);
    this.port?.close();
    this.port = undefined;
    const entries = [...this.waiting.values()];
    this.waiting.clear();
    for (const { reject, timer } of entries) {
      clearTimeout(timer);
      reject(error);
    }
    this.setState('failed');
    this.start();
  }

  private setState(state: EngineState): void {
    this.currentState = state;
    this.onState();
  }
}
