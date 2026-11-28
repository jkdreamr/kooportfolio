/**
 * Seeded streams for the football rules (a copy of Banner Rush's, kept
 * separate so no shared chunk appears between the two lazy modes).
 * A stream is one Int32 slot; `draw` advances it (mulberry32).
 */
export function draw(streams: Int32Array, i: number): number {
  const s = (streams[i] + 0x6d2b79f5) | 0;
  streams[i] = s;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Derives an independent stream seed from a seed and a salt. */
export function deriveSeed(seed: number, salt: number): number {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= Math.imul(salt + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  return (h ^ (h >>> 16)) | 0;
}

export const FNV_OFFSET = 0x811c9dc5;
/** FNV-1a over the bytes of a typed array's buffer view. */
export function fnvView(view: ArrayBufferView, h = FNV_OFFSET): number {
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
  return h >>> 0;
}
/** FNV-1a step over one 32-bit integer. */
export function fnvInt(n: number, h: number): number {
  for (let k = 0; k < 4; k++) h = Math.imul(h ^ ((n >>> (k * 8)) & 255), 0x01000193);
  return h >>> 0;
}
