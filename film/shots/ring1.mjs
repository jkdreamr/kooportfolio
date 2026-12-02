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
const mk = (id, o) => { const table = Array.from({ length: o.frames + 1 }, (_, f) => cam(o.z(f))); o.grow = (f) => grow(o.z(f)) + (o.rip ? o.rip(f) : 0); check(table, 60, {}, id); return { id, kind: "prop", prop: "ring1", fov: FOV, table, ...o }; };
// Lengths are film/RINGS.md's: open = bars 0-4 (446 frames at 60 fps = 223 at 30), close = bars 51-56 (558 = 279).
const BAR = 1.860352 * 60, N = 446, PASS = N - 6; // the lens crosses the page 3 delivered frames before the out point
const zin = (f) => { const u = Math.min(1.02, f / PASS); return D0 * (1 - (0.3 * u + 0.7 * u * u)); }; // already moving on frame 0, only ever gains
export const ringIn = mk("ring1", {
  frames: N, seed: [0.52, 0.522], petals: 7, depth: 0, z: zin,
  // on beat 1 the tear jumps out of the counter into the letter's stroke, with the same spring as the petals
  rip: (f) => { const t = f - BEAT; return t < 0 ? 0 : 0.7 * (1 - Math.exp(-t / 9) * Math.cos(t * 0.3)); },
  // cracked from frame 0, it bursts toward the lens on beat 1 and springs (one overshoot), then keeps folding back to the pass
  open: (f) => {
    const t = f - BEAT, crack = 0.16 * Math.pow(Math.min(1, (f + 1) / 6), 0.7) + 0.06 * Math.min(1, f / BEAT);
    const burst = t < 0 ? 0 : 0.33 * (1 - Math.exp(-t / 9) * Math.cos(t * 0.3)), rest = t < 0 ? 0 : 0.45 * Math.pow(Math.min(1, t / (PASS - 60 - BEAT)), 1.3);
    return crack + burst + rest;
  },
  // three scraps torn out by the burst fly at the lens and off past the frame edges, tumbling
  scraps: (f) => [[1.5, -0.5, 30, 0], [-1.9, 0.8, 38, 3], [0.7, 1.2, 46, 7]].map(([ex, ey, T, d], i) => {
    const u = (f - BEAT - d) / T; if (u < 0 || u > 1.15) return null;
    const ze = zin(BEAT + d + T) + 0.4, e = 1 - Math.pow(1 - Math.min(1, u), 1.6) + Math.max(0, u - 1);
    return { pos: [ex * e * (ze / D0) * 1.6, ey * e * (ze / D0) * 1.6 + 0.5 * Math.sin(Math.PI * Math.min(1, u)), 0.05 + ze * e], rot: [u * (7 + i * 2), u * (5 - i * 3) + i, u * 4 + i * 2], s: 0.16 + 0.04 * i };
  }),
  // home's h0 plate already has the island at half the frame, far bigger than the o. So the plate is drawn small at
  // first, the island sized to sit whole in the o, and grows with the hole to its true size as the hole fills the frame;
  // it is also slid to hold the island (above centre on h1's heading) in the o. Both are gone two frames before the out point.
  zoom: (f) => { const z = zin(f), q = (0.075 * ringIn.grow(f) * D0) / Math.max(z, 1e-3); const s0 = Math.min(1, q / Math.pow(1 + Math.pow(q, 4), 0.25)), a = Math.max(0, Math.min(1, (f - 300) / 80)), u = Math.max(0, Math.min(1, (f - 380) / 62)); return s0 * (1 - 0.3 * a * a * (3 - 2 * a) * (1 - u) * (1 - u)); }, // settles onto 1 with no step, two delivered frames before the out point: the island keeps growing to the join
  shift: (f) => { const s = ringIn.zoom(f), u = Math.max(0, Math.min(1, (s - 0.45) / 0.5)), cy = 0.32 + 0.04 * Math.max(0, Math.min(1, (f - 150) / 296)); return [0, (cy - 0.5) * (1 - u * u * (3 - 2 * u))]; },
  plate: (f) => f,
});
const M = Math.round(3 * BAR), SEAL = Math.round(0.75 * BAR), TOTAL = 558;
export const ringOut = mk("ring1x", {
  frames: TOTAL, seed: [0.614, 0.522], petals: 7, depth: 6,
  rip: (f) => 0.7 * Math.sqrt(ringOut.open(f)), // the mirror of the opening: the tear reaches into the letter and heals back to the counter as the petals fold in
  z: (f) => D0 * (1 - Math.pow(1 - Math.min(1, f / M), 1.6)), // fastest leaving the hole (no ease-in after a ring), settling onto the locked page
  open: (f) => 1 - Math.pow(Math.max(0, Math.min(1, (f - 150) / (M - 150))), 1.5), // the petals fold in as the page settles
  plate: (f) => f,
});
export default ringIn;
