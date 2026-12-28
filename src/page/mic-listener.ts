import { ClickDetector } from './click-detector';
import { nativeEnabled, nativeGetUserMedia, nativeTrack } from './natives';

/**
 * Opens the same microphone without noise suppression, which would remove a snap's click.
 * Falls back to a private copy of the site's own track. The sound is only measured, never kept.
 */
async function openRaw(siteTrack: MediaStreamTrack): Promise<MediaStreamTrack> {
  const { deviceId } = nativeTrack.getSettings.call(siteTrack);
  try {
    const stream = await nativeGetUserMedia.call(navigator.mediaDevices, {
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    return stream.getAudioTracks()[0];
  } catch {
    return nativeTrack.clone.call(siteTrack);
  }
}

export class MicListener {
  private track: MediaStreamTrack | undefined;
  private isOpening = false;

  constructor(private readonly onClick: () => void) {}

  get isLive(): boolean {
    return this.track?.readyState === 'live';
  }

  async start(siteTrack: MediaStreamTrack, isStillWanted: () => boolean): Promise<void> {
    if (this.isLive || this.isOpening) return;
    this.isOpening = true;
    try {
      const track = await openRaw(siteTrack);
      nativeEnabled.set(track, true);
      if (!isStillWanted()) return nativeTrack.stop.call(track);
      this.track = track;
      void this.listen(track);
    } finally {
      this.isOpening = false;
    }
  }

  stop(): void {
    if (this.track) nativeTrack.stop.call(this.track);
    this.track = undefined;
  }

  private async listen(track: MediaStreamTrack): Promise<void> {
    const reader = new MediaStreamTrackProcessor({ track: track as MediaStreamAudioTrack }).readable.getReader();
    let detector: ClickDetector | undefined;
    let samples = new Float32Array(0);
    try {
      for (;;) {
        const { value: chunk, done } = await reader.read();
        if (done) return;
        try {
          detector ??= new ClickDetector(chunk.sampleRate);
          if (samples.length !== chunk.numberOfFrames) samples = new Float32Array(chunk.numberOfFrames);
          chunk.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
        } finally {
          chunk.close();
        }
        if (detector.push(samples)) this.onClick();
      }
    } catch (error) {
      console.warn('[Snap Vanish] Stopped listening for the snap sound', error);
      if (this.track === track) this.stop();
    }
  }
}
