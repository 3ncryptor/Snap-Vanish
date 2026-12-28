import { ENGINE_PORT, PAGE_HELLO, PAGE_PORT } from './shared/protocol';
import { meetingCode } from './shared/sites';
import type { BackgroundMessage, BridgeToPage, Meeting, PageToBridge, Status, TabMessage } from './shared/status';

/** Runs in the extension's own world and passes messages between the page, the popup and the engine frame. */
const { port1: page, port2: pagePort } = new MessageChannel();
let status: Status | undefined;
let engineFrame: HTMLIFrameElement | undefined;
let isConnected = false;
let onPreview: ((picture: string) => void) | undefined;

const toPage = (message: BridgeToPage, transfer: Transferable[] = []): void => page.postMessage(message, transfer);

async function sendSettings(): Promise<void> {
  toPage({ kind: 'settings', settings: (await chrome.storage.local.get('settings')).settings });
}

/** The switch belongs to one meeting, so ask again whenever a camera starts: Meet can open a new call in the same page. */
async function checkPower(): Promise<void> {
  const message: BackgroundMessage = { type: 'is-on', code: meetingCode(location.href) };
  toPage({ kind: 'power', isOn: (await chrome.runtime.sendMessage<BackgroundMessage, boolean>(message)) === true });
}

function toDataUrl(jpeg: Uint8Array): string {
  const CHUNK = 0x8000;
  let text = '';
  for (let i = 0; i < jpeg.length; i += CHUNK) text += String.fromCharCode(...jpeg.subarray(i, i + CHUNK));
  return `data:image/jpeg;base64,${btoa(text)}`;
}

function openEngine(): void {
  engineFrame?.remove();
  const frame = document.createElement('iframe');
  const url = chrome.runtime.getURL('engine.html');
  frame.src = url;
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:0;bottom:0;border:0;opacity:0;pointer-events:none';
  frame.onload = () => {
    const { port1, port2 } = new MessageChannel();
    frame.contentWindow?.postMessage(ENGINE_PORT, new URL(url).origin, [port1]);
    toPage({ kind: 'engine' }, [port2]);
  };
  document.documentElement.append(frame);
  engineFrame = frame;
}

page.onmessage = ({ data }: MessageEvent<PageToBridge>) => {
  if (data.kind === 'need-engine') return openEngine();
  if (data.kind === 'preview') {
    onPreview?.(toDataUrl(data.jpeg));
    onPreview = undefined;
    return;
  }
  const before = status;
  status = data.status;
  if (status.hasCamera && !before?.hasCamera) checkPower().catch(() => undefined); // stays as it was
  if (status.phase !== (before?.phase ?? 'present') || status.isOn !== (before?.isOn ?? false)) {
    const message: BackgroundMessage = { type: 'badge', isOn: status.isOn, phase: status.phase };
    chrome.runtime.sendMessage(message).catch(() => undefined); // only the badge depends on this
  }
};

function connect(): void {
  if (isConnected) return;
  isConnected = true;
  window.postMessage(PAGE_PORT, location.origin, [pagePort]);
  void sendSettings();
  checkPower().catch(() => undefined); // stays off
}

window.addEventListener('message', (event) => {
  if (event.source === window && event.data === PAGE_HELLO) connect();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) toPage({ kind: 'settings', settings: changes.settings.newValue });
});

chrome.runtime.onMessage.addListener((message: TabMessage, _sender, respond) => {
  if (message.type === 'preview') {
    if (!status?.hasCamera) return;
    onPreview = respond;
    toPage({ kind: 'preview', isPractice: message.isPractice });
    return true;
  }
  if (message.type === 'rehearse') {
    if (status?.hasCamera) toPage({ kind: 'rehearse' });
    return;
  }
  if (message.type === 'power') {
    toPage({ kind: 'power', isOn: message.isOn });
    return;
  }
  if (message.type === 'find-meeting') {
    if (window === window.top) respond({ code: meetingCode(location.href) } satisfies Meeting);
    return;
  }
  // Frames without a camera stay quiet, so the frame that has one gives the answer.
  const isInCall = status?.hasCamera || (status && status.phase !== 'present');
  if (!isInCall) return;
  if (message.type === 'snap') toPage({ kind: 'snap', goal: message.goal });
  respond(status);
  return;
});
