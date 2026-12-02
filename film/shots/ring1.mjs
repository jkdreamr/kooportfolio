// Ring 1 (TREATMENT "Ring chain"), kind "prop" (film/props/ring1.js, rendered by film/harness/render-prop.mjs).
// IN  (bars 0-4): the locked page with "Koo." at half the frame width; the counter of the first "o" bursts into
//   petals on frames 0 to 2 and the camera, already moving on frame 0, flies one straight level line through it (ease-in
//   only). The plate (the Home fall, ending on h1's frame 0) is the world behind the page from the first open frame.
// OUT (the ending, mirror): the same move backwards out of the second "o": the plate hangs behind the page, so the island
//   stays inside the letter as the camera pulls back; the petals fold in and seal the o; the page is then locked.
import { check } from "../harness/steady.mjs";
const FOV = 30, BEAT = 27.9, TAN = Math.tan((FOV * Math.PI) / 360);
const D0 = 4.5 / TAN / 1.25; // the page fills the frame at 4.5 / TAN; 1.25 closer puts the word at half the frame width
const cam = (z) => ({ pos: [0, 0, z], target: [0, 0, z - 10], fov: FOV, roll: 0 });
// the tear spreads into the letter as the lens nears it, so the letter's black stroke never fills the frame
const grow = (z) => 1 + 2.4 * Math.pow(Math.max(0, Math.min(1, 1 - z / (0.5 * D0))), 2);
const mk = (id, o) => { const table = Array.from({ length: o.frames + 1 }, (_, f) => cam(o.z(f))); o.grow = (f) => grow(o.z(f)); check(table, 60, {}, id); return { id, kind: "prop", prop: "ring1", fov: FOV, table, ...o }; };
// Lengths are film/RINGS.md's: open = bars 0-4 (446 frames at 60 fps = 223 at 30), close = bars 51-56 (558 = 279).
const BAR = 1.860352 * 60, N = 446, PASS = N - 6; // the lens crosses the page 3 delivered frames before the out point
const zin = (f) => { const u = Math.min(1.02, f / PASS); return D0 * (1 - (0.3 * u + 0.7 * u * u)); }; // already moving on frame 0, only ever gains
export const ringIn = mk("ring1", {
  frames: N, seed: [0.52, 0.522], petals: 7, depth: 0, z: zin,
  open: (f) => Math.min(1, 0.4 * Math.pow(Math.min(1, (f + 1) / 16), 0.6) + 0.6 * Math.min(1, f / (PASS - 60))),
  // the island sits above centre on h1's heading (measured on the plate); slide the plate to hold it in the o, easing the slide out
  // as the hole comes to fill the frame so the last frames are the plain plate
  shift: (f) => {
    const K = [[0, 0.428], [120, 0.41], [240, 0.382], [360, 0.328], [446, 0.33]], j = Math.max(1, K.findIndex((k) => k[0] >= f)), [a, b] = [K[j - 1], K[j]];
    const cy = a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]), u = Math.max(0, Math.min(1, (f - 300) / 130)), w = 1 - u * u * (3 - 2 * u);
    return [0, (cy - 0.5) * w];
  },
  plate: (f) => f,
});
const M = Math.round(3 * BAR), SEAL = Math.round(0.75 * BAR), TOTAL = 558;
export const ringOut = mk("ring1x", {
  frames: TOTAL, seed: [0.614, 0.522], petals: 7, depth: 4,
  z: (f) => D0 * (1 - Math.pow(1 - Math.min(1, f / M), 1.6)), // fastest leaving the hole (no ease-in after a ring), settling onto the locked page
  open: (f) => 1 - Math.pow(Math.max(0, Math.min(1, (f - 150) / (M - 150))), 1.5), // the petals fold in as the page settles
  plate: (f) => f,
});
export default ringIn;
