// Camera tables (60 fps) for the korea-day sequence, 279 delivered frames at 30 fps = j1 84 + j2 98 + j3 97, joined by
// straight cuts (no flat frames, no covers, no grades). Every table is one straight line (j1: the jet's own single left
// veer), level horizon, constant speed, and passes harness/steady.mjs check().
// Render (dev server on :5199; SwiftShader because llvmpipe stalls on Korea), then assemble with film/lib/korea-day-ring.py:
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 30 --to 84 --out film/out/r_j1
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 30 --to 98 --out film/out/r_j2
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j3.mjs --w 960 --h 540 --fps 30 --to 97 --out film/out/r_j3
globalThis.window ??= globalThis;
await import("./korea-day.js");
import { check } from "../harness/steady.mjs";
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
// j1 (Home, day): the real plane journey at 0.8 of its real rate (its veer would otherwise pan faster than 40 deg/s), the jet already airborne on frame 0. The lens looks aft into the
// right engine's intake (film-only spinning fan inside the real nacelle) from a point pulling straight out ahead of it at
// a constant rate, level: fan, nacelle, wing, whole jet, with Home's field, trestle and rim falling away behind it as the
// jet makes its one left veer and climbs into the journey's own haze (veil driven film-side, never complete).
const A = { p0: 0.155, rate: 0.8, intake: [2.25, -0.45, 0.875], dir: [-0.22, 0.2, 1], d0: 0.2, pull: 0.055, veil0: 76, veilLen: 92, veilMax: 0.8, ...P.A };
// jet-local -> world, as the ride sets it (rotation order YXZ: heading, pitch, roll)
const jetLocal = (j, [x, y, z]) => {
  const cr = Math.cos(j.roll), sr = Math.sin(j.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr];
  const cp = Math.cos(j.pitch), sp = Math.sin(j.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const ch = Math.cos(j.heading), sh = Math.sin(j.heading); [x, z] = [x * ch + z * sh, -x * sh + z * ch];
  return [x, y, z];
};
export const j1 = { frames: 168, table: null, p: null, intake: A.intake };
{
  const n = Math.hypot(...A.dir);
  j1.p = Array.from({ length: 168 + 11 }, (_, f) => A.p0 + (A.rate * f) / 60 / 18);
  j1.table = j1.p.map((pj, f) => {
    const j = kd.jetPose(pj), ch = Math.cos(j.heading), sh = Math.sin(j.heading), d = A.d0 + A.pull * f, I = jetLocal(j, A.intake), l = A.dir.map((v) => (v / n) * d);
    return { pos: [j.x + I[0] + l[0] * ch + l[2] * sh, j.y + I[1] + l[1], j.z + I[2] - l[0] * sh + l[2] * ch], target: [j.x + I[0], j.y + I[1], j.z + I[2]], fov: 62, roll: 0, near: 0.01, veil: A.veilMax * kd.smooth((f - A.veil0) / A.veilLen) };
  });
  j1.lint = check(j1.table, 60, undefined, "j1");
}
// j2 (Korea, day): ONE straight line east along the promenade (z = 12) at head height. Out of the same haze off the west
// rim, down to the paving, through the arch of Sungnyemun (tunnel 1.8 wide, crown 1.85), then along the promenade past the
// playground, the plaza and its people, the subway entrance, the store and the pojangmacha, the river on the right.
const B = { v: 26, x0: -57.5, z: 12, ...P.B };
export const j2 = { frames: 196, table: null };
{
  const yk = P.By ?? [[0, 3.2], [16, 1.05], [28, 1.05], [40, 1.5]];
  j2.table = table((d) => ({ x: B.x0 + d, z: B.z, h: Math.PI / 2 }), height(yk), { frames: 196, v: B.v, fov: 62 });
  j2.table.forEach((c, f) => { c.veil = A.veilMax * (1 - kd.smooth((f + 4) / 44)); });
  j2.lint = check(j2.table, 60, undefined, "j2");
}
// j3 (Korea, day falling to dusk): ONE straight line east down the Han at water level: out from the fountain at the bridge,
// past the boats and the ferry, into the stone canal and up toward the real paper lanterns under the gallery of the gate
// at the river mouth. The hour runs 15.5 -> 18.7 over the shot (the site's own daylight clock). Ends short of the lanterns, still moving.
const C = { v: 24, x1: 67.6, slope: 0.107, zAt: [69.8, 39.8], hour: [15.5, 18.7], ...P.C };
export const j3 = { frames: 194, table: null };
{
  const n = Math.hypot(1, C.slope), run = (C.v * 194) / 60, x0 = C.x1 - run / n, X = (x) => (x - x0) * n;
  const yk = P.Cy ?? [[0, -1.05], [X(50), -1.05], [X(60), -0.9], [X(C.x1) + 2, 2.3]];
  j3.table = table((d) => ({ x: x0 + d / n, z: C.zAt[1] + (x0 + d / n - C.zAt[0]) * C.slope, h: Math.atan2(1, C.slope) }), height(yk), { frames: 194, v: C.v, fov: 62 });
  j3.table.forEach((c, f) => { c.hour = C.hour[0] + (C.hour[1] - C.hour[0]) * kd.smooth(f / 194); });
  j3.lint = check(j3.table, 60, undefined, "j3");
}
if (process.argv[1]?.endsWith("korea-day-paths.mjs")) for (const [n, s] of [["j1", j1], ["j2", j2], ["j3", j3]]) console.log(n, JSON.stringify(s.lint), s.table[0].pos.map((v) => +v.toFixed(1)), s.table[s.frames].pos.map((v) => +v.toFixed(1)));
