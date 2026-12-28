/** The browser's own functions, saved before anything replaces them. */
const trackProto = MediaStreamTrack.prototype;

function accessor<T>(name: 'enabled' | 'label'): { get(track: MediaStreamTrack): T; set(track: MediaStreamTrack, value: T): void } {
  const descriptor = Object.getOwnPropertyDescriptor(trackProto, name);
  if (!descriptor?.get) throw new Error(`MediaStreamTrack.${name} is missing`);
  const { get, set } = descriptor;
  return { get: (track) => get.call(track), set: (track, value) => set?.call(track, value) };
}

export const nativeEnabled = accessor<boolean>('enabled');
export const nativeLabel = accessor<string>('label');
export const nativeTrack = {
  stop: trackProto.stop,
  clone: trackProto.clone,
  getSettings: trackProto.getSettings,
  getCapabilities: trackProto.getCapabilities,
  getConstraints: trackProto.getConstraints,
  applyConstraints: trackProto.applyConstraints,
};
export const nativeGetUserMedia = MediaDevices.prototype.getUserMedia;
