// Ring 1 (TREATMENT "Ring chain"), kind "prop" (film/props/ring1.js, rendered by film/harness/render-prop.mjs).
// IN  (o1 + o2, 4 beats): the locked page with "Koo." at half the frame width; the counter of the first "o" bursts into
//   petals on frames 0 to 2 and the camera, already moving on frame 0, flies one straight level line through it (ease-in
//   only). The plate (the Home fall, ending on h1's frame 0) is the world behind the page from the first open frame.
// OUT (the ending, mirror): the same move backwards out of the second "o": the plate hangs behind the page, so the island
//   stays inside the letter as the camera pulls back; the petals fold in and seal the o; the page is then locked.
import { check } from "../harness/steady.mjs";
const FOV = 30, BEAT = 27.9, TAN = Math.tan((FOV * Math.PI) / 360);
const D0 = 4.5 / TAN / 1.25; // the page fills the frame at 4.5 / TAN; 1.25 closer puts the word at half the frame width
const cam = (z) => ({ pos: [0, 0, z], target: [0, 0, z - 10], fov: FOV, roll: 0 });
const mk = (id, o) => { const table = Array.from({ length: o.frames + 1 }, (_, f) => cam(o.z(f))); check(table, 60, {}, id); return { id, kind: "prop", prop: "ring1", fov: FOV, table, ...o }; };
const N = Math.round(4 * BEAT), PASS = N - 4; // the lens crosses the page 4 frames (60 fps) before the out point
const zin = (f) => { const u = f / PASS; return D0 * (1 - (0.25 * u + 0.75 * u * u * u)); }; // starts at a quarter of the mean speed, only ever gains
export const ringIn = mk("ring1", {
  frames: N, seed: [0.52, 0.522], petals: 7, depth: 0, z: zin,
  open: (f) => Math.min(1, 0.22 * Math.min(1, (f + 1) / 4) + 0.78 * Math.pow(Math.min(1, f / (PASS - 6)), 0.7)),
  plate: (f) => f,
});
const M = Math.round(3 * BEAT), SEAL = Math.round(1 * BEAT), HOLD = Math.round(1 * BEAT);
export const ringOut = mk("ring1x", {
  frames: M + SEAL + HOLD, seed: [0.614, 0.522], petals: 7, depth: 2.75,
  z: (f) => D0 * (1 - Math.pow(1 - Math.min(1, f / M), 1.6)), // fastest leaving the hole, settling onto the locked page
  open: (f) => 1 - Math.pow(Math.max(0, Math.min(1, (f - M + 6) / SEAL)), 1.5), // the petals fold in once the page has settled
  plate: (f) => f,
});
export default ringIn;
