const DILATE_FRACTION = 0.032;
const SOLID = 90;
const VOTE_SHARE = 0.25;
const KEEP_MARGIN = 6;

/** Grows a mask by `radius` pixels with a box maximum, one axis at a time. */
function dilateAxis(src: Uint8Array, width: number, height: number, radius: number, horizontal: boolean): Uint8Array {
  const out = new Uint8Array(src.length);
  const lines = horizontal ? height : width;
  const length = horizontal ? width : height;
  const step = horizontal ? 1 : width;
  const lineStep = horizontal ? width : 1;
  for (let line = 0; line < lines; line++) {
    const base = line * lineStep;
    for (let i = 0; i < length; i++) {
      const end = Math.min(length - 1, i + radius);
      let max = 0;
      for (let j = Math.max(0, i - radius); j <= end; j++) {
        const value = src[base + j * step];
        if (value > max) max = value;
      }
      out[base + i * step] = max;
    }
  }
  return out;
}

/**
 * On smooth walls the detailed model sometimes sees a person who is not there. Keeps only the blobs
 * that a second, simpler model also sees. `vote` is that model's person confidence, 0..1.
 */
export function dropGhosts(person: Uint8Array, vote: Float32Array, width: number, height: number): Uint8Array {
  const visited = new Uint8Array(person.length);
  const kept = new Uint8Array(person.length);
  for (let start = 0; start < person.length; start++) {
    if (visited[start] || person[start] < SOLID) continue;
    const blob = [start];
    visited[start] = 1;
    let votes = 0;
    for (let next = 0; next < blob.length; next++) {
      const i = blob[next];
      if (vote[i] > 0.5) votes += 1;
      const x = i % width;
      const around = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width < person.length ? i + width : -1];
      for (const n of around) {
        if (n < 0 || visited[n] || person[n] < SOLID) continue;
        visited[n] = 1;
        blob.push(n);
      }
    }
    if (votes >= blob.length * VOTE_SHARE) for (const i of blob) kept[i] = 1;
  }
  const near = dilateAxis(dilateAxis(kept, width, height, KEEP_MARGIN, true), width, height, KEEP_MARGIN, false);
  return person.map((value, i) => (near[i] ? value : 0));
}

/** Turns background confidence (0..1) into interleaved [person, grown person] bytes. */
export function packPersonMask(background: Float32Array, vote: Float32Array, width: number, height: number): Uint8Array<ArrayBuffer> {
  const seen = Uint8Array.from(background, (value) => Math.round((1 - Math.min(1, Math.max(0, value))) * 255));
  const person = dropGhosts(seen, vote, width, height);
  const radius = Math.max(1, Math.round(width * DILATE_FRACTION));
  const grown = dilateAxis(dilateAxis(person, width, height, radius, true), width, height, radius, false);
  const packed = new Uint8Array(person.length * 2);
  for (let i = 0; i < person.length; i++) {
    packed[i * 2] = person[i];
    packed[i * 2 + 1] = grown[i];
  }
  return packed;
}
