import { PAGE_HELLO, PAGE_PORT } from '../shared/protocol';
import { parseSettings } from '../shared/settings';
import type { BridgeToPage, PageToBridge } from '../shared/status';
import { Controller } from './controller';
import { nativeGetUserMedia } from './natives';
import { MicGate, patchTracks } from './tracks';

const SETTINGS_WAIT_MS = 1500;

function start(): void {
  let bridge: MessagePort | undefined;
  const send = (message: PageToBridge): void => bridge?.postMessage(message);
  const gate = new MicGate();
  const controller = new Controller(gate, () => send({ kind: 'need-engine' }), (status) => send({ kind: 'status', status }));

  let markReady: () => void = () => undefined;
  const settingsReady = new Promise<boolean>((resolve) => {
    markReady = () => resolve(true);
  });

  const receive = ({ data, ports }: MessageEvent<BridgeToPage>): void => {
    if (data.kind === 'settings') {
      controller.applySettings(parseSettings(data.settings));
      markReady();
    } else if (data.kind === 'power') {
      controller.switchTo(data.isOn);
    } else if (data.kind === 'preview') {
      controller.preview(data.isPractice, (jpeg) => bridge?.postMessage({ kind: 'preview', jpeg } satisfies PageToBridge, [jpeg.buffer]));
    } else if (data.kind === 'rehearse') {
      controller.rehearse();
    } else if (data.kind === 'snap') controller.snap(data.goal);
    else if (data.kind === 'engine' && ports[0]) controller.engine.connect(ports[0]);
  };
  window.addEventListener('message', (event) => {
    if (bridge || event.source !== window || event.data !== PAGE_PORT || !event.ports[0]) return;
    event.stopImmediatePropagation();
    bridge = event.ports[0];
    bridge.onmessage = receive;
  });
  window.postMessage(PAGE_HELLO, location.origin);

  patchTracks(gate, () => controller.onChange());

  const isScreenCapture = (constraints?: MediaStreamConstraints): boolean => {
    const video = constraints?.video;
    return typeof video === 'object' && 'mandatory' in video;
  };
  MediaDevices.prototype.getUserMedia = async function getUserMedia(this: MediaDevices, constraints?: MediaStreamConstraints) {
    const stream = await nativeGetUserMedia.call(this, constraints);
    if (isScreenCapture(constraints)) return stream;
    // Always, even when switched off: a site keeps its camera and mic when the user switches on later.
    for (const track of stream.getAudioTracks()) gate.adopt(track);
    const isConnected = await Promise.race([settingsReady, new Promise<boolean>((resolve) => setTimeout(resolve, SETTINGS_WAIT_MS, false))]);
    if (!isConnected) return stream;
    try {
      const video = stream.getVideoTracks().map((track) => controller.addCamera(track));
      controller.onChange();
      return new MediaStream([...stream.getAudioTracks(), ...video]);
    } catch (error) {
      console.error('[Snap Vanish] Could not take over the camera, so it is unchanged', error);
      return stream;
    }
  };
}

const isSupported = 'mediaDevices' in navigator && 'MediaStreamTrackProcessor' in window && 'MediaStreamTrackGenerator' in window;
if (isSupported) start();
