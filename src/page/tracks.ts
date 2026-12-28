import { nativeEnabled, nativeLabel, nativeTrack } from './natives';

/** The camera behind a track we made. Every copy the site takes shares one source. */
export interface CameraSource {
  readonly track: MediaStreamTrack;
  retain(copy: MediaStreamTrack): void;
  release(copy: MediaStreamTrack): void;
}

const cameras = new WeakMap<MediaStreamTrack, CameraSource>();

export function presentAsCamera(track: MediaStreamTrack, source: CameraSource): void {
  cameras.set(track, source);
  source.retain(track);
}

/**
 * Silences the site's microphone tracks while the user is gone. The site keeps its own idea of
 * `enabled`, so a user who was muted before vanishing is still muted when they come back.
 */
export class MicGate {
  private readonly wanted = new Map<MediaStreamTrack, boolean>();
  private isShut = false;

  get tracks(): readonly MediaStreamTrack[] {
    return [...this.wanted.keys()].filter((track) => track.readyState === 'live');
  }

  has(track: MediaStreamTrack): boolean {
    return this.wanted.has(track);
  }

  adopt(track: MediaStreamTrack, isEnabled = nativeEnabled.get(track)): void {
    track.addEventListener('ended', () => this.wanted.delete(track));
    this.setWanted(track, isEnabled);
  }

  getWanted(track: MediaStreamTrack): boolean {
    return this.wanted.get(track) ?? nativeEnabled.get(track);
  }

  setWanted(track: MediaStreamTrack, isEnabled: boolean): void {
    this.wanted.set(track, isEnabled);
    nativeEnabled.set(track, isEnabled && !this.isShut);
  }

  drop(track: MediaStreamTrack): void {
    this.wanted.delete(track);
  }

  shut(isShut: boolean): void {
    this.isShut = isShut;
    for (const [track, isEnabled] of this.wanted) nativeEnabled.set(track, isEnabled && !isShut);
  }
}

/** Makes our tracks answer like the real camera, and routes `enabled` through the mic gate. */
export function patchTracks(gate: MicGate, onStop: () => void): void {
  const proto = MediaStreamTrack.prototype;
  const forward = <K extends 'getSettings' | 'getCapabilities' | 'getConstraints' | 'applyConstraints'>(name: K): void => {
    const native = nativeTrack[name] as (...args: unknown[]) => unknown;
    const replacement = {
      [name](this: MediaStreamTrack, ...args: unknown[]) {
        return native.apply(cameras.get(this)?.track ?? this, args);
      },
    }[name];
    Object.defineProperty(proto, name, { value: replacement, writable: true, configurable: true, enumerable: true });
  };
  forward('getSettings');
  forward('getCapabilities');
  forward('getConstraints');
  forward('applyConstraints');

  proto.stop = function stop(this: MediaStreamTrack) {
    nativeTrack.stop.call(this);
    gate.drop(this);
    cameras.get(this)?.release(this);
    onStop();
  };
  proto.clone = function clone(this: MediaStreamTrack) {
    const copy = nativeTrack.clone.call(this);
    const camera = cameras.get(this);
    if (camera) presentAsCamera(copy, camera);
    if (gate.has(this)) gate.adopt(copy, gate.getWanted(this));
    return copy;
  };
  MediaStream.prototype.clone = function clone(this: MediaStream) {
    return new MediaStream(this.getTracks().map((track) => track.clone()));
  };
  Object.defineProperty(proto, 'label', {
    get(this: MediaStreamTrack) {
      return nativeLabel.get(cameras.get(this)?.track ?? this);
    },
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(proto, 'enabled', {
    get(this: MediaStreamTrack) {
      return gate.getWanted(this);
    },
    set(this: MediaStreamTrack, value: unknown) {
      if (gate.has(this)) gate.setWanted(this, Boolean(value));
      else nativeEnabled.set(this, Boolean(value));
    },
    configurable: true,
    enumerable: true,
  });
}
