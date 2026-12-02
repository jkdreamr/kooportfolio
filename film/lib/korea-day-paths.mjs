// Camera tables (60 fps) for the korea-day sequence (pop-up cut, film/POPUP.md), 279 delivered frames at 30 fps =
// j1 84 + j2 98 + j3 97. j1 -> j2 is transition #9 (the jet's wing sweeps across the lens, Korea is behind it); j2 -> j3 and
// the OUT are straight cuts. Every table is one straight line (j1: the jet's own single left veer), level horizon, constant
// speed, and passes harness/steady.mjs check().
// Render (dev server on :5199; SwiftShader because llvmpipe stalls on Korea), then assemble with film/lib/korea-day-ring.py:
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 30 --to 84 --out film/out/r_j1
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 30 --to 98 --out film/out/r_j2
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j3.mjs --w 960 --h 540 --fps 30 --to 97 --out film/out/r_j3
globalThis.window ??= globalThis;
await import("./korea-day.js");
import { check } from "../harness/steady.mjs";
import { aheadRadius, waveRadius } from "../harness/popup.mjs";
const kd = globalThis.__kd, DEG = Math.PI / 180;
// keys: [[d, y], ...] -> smooth height (monotone between keys, C1)
const height = (keys) => (d) => {
  if (d <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (d <= keys[i][0]) { const u = (d - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]); return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * u * u * (3 - 2 * u); }
  return keys[keys.length - 1][1];
};
// plan(d) -> { x, z, h } (h = heading, radians, atan2(dx, dz)); table over frames + handles at speed v
function table(plan, y, { frames, v, fov, handles = 10, ahead = 8, tilt = 0, win = 0.75, crab = 0 }) {
  const out = [];
  for (let f = 0; f <= frames + handles; f++) {
    const d = (v * f) / 60, a = plan(d), y0 = y(d), slope = (y(d + win * v / 2) - y(d - win * v / 2)) / (win * v); // slope averaged over `win` seconds
    out.push({ pos: [a.x, y0, a.z], target: [a.x + Math.sin(a.h + crab) * ahead, y0 + (slope + tilt) * ahead, a.z + Math.cos(a.h + crab) * ahead], fov, roll: 0, near: 0.05 });
  }
  return out;
}
// line from (x0,z0) on heading h0 for `run`, then an arc of radius R turning by `turn` (signed, radians), then straight on
const lineArc = (x0, z0, h0, run, R, turn) => (d) => {
  if (d <= run) return { x: x0 + Math.sin(h0) * d, z: z0 + Math.cos(h0) * d, h: h0 };
  const sx = x0 + Math.sin(h0) * run, sz = z0 + Math.cos(h0) * run, sg = Math.sign(turn), arc = Math.abs(turn) * R;
  const cx = sx + Math.cos(h0) * R * sg, cz = sz - Math.sin(h0) * R * sg, a = Math.min(d - run, arc) / R * sg, h = h0 + a;
  const ex = cx - Math.cos(h) * R * sg, ez = cz + Math.sin(h) * R * sg, over = Math.max(0, d - run - arc);
  return { x: ex + Math.sin(h) * over, z: ez + Math.cos(h) * over, h };
};
export const P = JSON.parse(process.env.KD_P ?? "{}");
// j1 (Home, day, clear air): just behind and above the jet on its own track, already in flight on frame 0, the jet large
// and fixed in frame with Home's field, trestle and rim streaming under it round its ONE left veer. Transition #9: over
// the last `wipe` frames the camera closes on the right wing until its upper surface fills the lens; j2 begins behind it.
const A = { back: 5.5, up: 3.2, look: 0.5, p0: 0.1, v: 12, wipe: 16, tip: 40, wing: [-3, 0.055 + 0.15, -1.26], dip: 56, ...P.A };
// jet-local -> world, as the ride sets it (rotation order YXZ: heading, pitch, roll)
const jetLocal = (j, [x, y, z]) => {
  const cr = Math.cos(j.roll), sr = Math.sin(j.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr];
  const cp = Math.cos(j.pitch), sp = Math.sin(j.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const ch = Math.cos(j.heading), sh = Math.sin(j.heading); [x, z] = [x * ch + z * sh, -x * sh + z * ch];
  return [x, y, z];
};
export const j1 = { frames: 168, table: null, p: null };
{
  const N = 168, LEN = 315.2, inv = (s) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (kd.jetPose(m).s < s) lo = m; else hi = m; } return (lo + hi) / 2; };
  const s0 = kd.jetPose(A.p0).s, j0 = kd.jetPose(0), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  j1.p = []; j1.table = [];
  for (let f = 0; f <= N + 10; f++) {
    const s = s0 + (A.v * f) / 60 / LEN, pj = inv(s), j = kd.jetPose(pj), m = s * LEN - A.back, c = m > 0 ? kd.jetPose(inv(m / LEN)) : { x: j0.x, z: j0.z + m };
    const chase = [c.x, j.y + A.up, c.z], dir0 = unit([j.x - chase[0], j.y + A.look - chase[1], j.z - chase[2]]);
    // end of the wipe: just above the wing, lens dipped `dip` degrees into its (nose-up) surface on the heading it already has
    const w = jetLocal(j, A.wing), end = [j.x + w[0], j.y + w[1], j.z + w[2]], hz = Math.hypot(dir0[0], dir0[2]), el = -(A.dip * DEG + j.pitch), dir1 = [(dir0[0] / hz) * Math.cos(el), Math.sin(el), (dir0[2] / hz) * Math.cos(el)];
    const u = Math.max(0, Math.min(1, (f - (N - A.wipe)) / A.wipe)), g = 1 - (1 - u) ** 2.5, t = kd.smooth((f - (N - A.tip)) / A.tip);
    const pos = chase.map((v, i) => v + (end[i] - v) * g), dir = unit(dir0.map((v, i) => v + (dir1[i] - v) * t));
    j1.p.push(pj); j1.table.push({ pos, target: pos.map((v, i) => v + dir[i] * 8), fov: 62, roll: 0, near: 0.05 });
  }
  j1.lint = check(j1.table, 60, undefined, "j1");
}
// j2 (Korea, day): ONE straight line east along the promenade (z = 12). It starts off the west rim with the island lying
// flat as white paper (pop-up moment): the standing world's edge jumps ahead of the camera on every beat, so the rim, the
// trees and Sungnyemun stand up and take ink as we reach them. SEOUL in paper letters stands up across the path on the
// bar line (the last letter lands on table frame `bar`), one letter per sixteenth; the camera flies through the gap after the E, through the arch
// of Sungnyemun (tunnel 1.8 wide, crown 1.85), and out into the plaza, where the rest of the district stands up in one wave.
const B = { v: 26, x0: -80, z: 12, lead: 26, bar: 55, title: -46.5, flood: [128, 176], ...P.B };
export const j2 = { frames: 196, table: null, radii: null, title: { x: B.title, z: B.z, from: B.bar - 28 }, centre: [B.x0, B.z] };
{
  const yk = P.By ?? [[0, 6], [24, 5.2], [40, 1.1], [50, 1.05], [66, 1.5]] // over the rim trees, then down to the path;
  j2.table = table((d) => ({ x: B.x0 + d, z: B.z, h: Math.PI / 2 }), height(yk), { frames: 196, v: B.v, fov: 62 });
  // beats fall 0.6 table frames after the first frame of j2 (film frame 84 = beat 6.02)
  const ahead = aheadRadius(j2.table, j2.centre, { lead: B.lead, phase: -0.6 }), flood = waveRadius(j2.table.length - 1, B.flood[0], B.flood[1], 260);
  j2.radii = ahead.map((r, f) => Math.max(r, flood[f]));
  j2.lint = check(j2.table, 60, undefined, "j2");
}
// j3 (Korea, day): ONE straight line east down the riverside street at head height, the normal world: cyclists, the
// crossing, the bridge, the Han on the right, toward the mouth of the road tunnel at the east rim. Still moving on the last frame (korea-night picks up the time-lapse).
const C = { v: 19, x0: -6, z: 17, y: 1.4, ...P.C };
export const j3 = { frames: 194, table: null };
{
  j3.table = table((d) => ({ x: C.x0 + d, z: C.z, h: Math.PI / 2 }), () => C.y, { frames: 194, v: C.v, fov: 62 });
  j3.lint = check(j3.table, 60, undefined, "j3");
}
if (process.argv[1]?.endsWith("korea-day-paths.mjs")) for (const [n, s] of [["j1", j1], ["j2", j2], ["j3", j3]]) console.log(n, JSON.stringify(s.lint), s.table[0].pos.map((v) => +v.toFixed(1)), s.table[s.frames].pos.map((v) => +v.toFixed(1)));
