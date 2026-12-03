// Camera tables (60 fps) for the korea-day sequence (pop-up cut, film/POPUP.md), 279 delivered frames at 30 fps =
// j1 56 + j2 223. j1 -> j2 is transition #9 (the jet's wing sweeps across the lens, Korea is behind it); the OUT is a
// straight cut on the crest (korea-night opens on j2's last pose). j1 is one straight line with a lens that never turns; j2
// is one line, one left arc, one line, with one ease in speed and one pitch-down at the end. Level horizon throughout; both
// pass harness/steady.mjs check().
// Render (dev server on :5199; SwiftShader because llvmpipe stalls on Korea), then assemble with film/lib/korea-day-ring.py:
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 30 --to 56 --out film/out/p_j1
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 30 --to 223 --out film/out/p_j2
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
// j1 (Home, day, clear air, 4 beats): the jet climbing out over Home, seen 3/4 from the front. The camera flies ahead of it
// on a straight line (the jet's own direction at the end of the shot) but slower, looking back with a lens that never turns,
// so the whole aircraft reads on frame 0, grows, and its right wing passes over the lens on the last frames: the shadowed
// underside fills the picture. j2 opens under that wing.
const A = { m1: 86, vj: 16, wing: [3, 0.42, -0.6], yaw: 0, up: -24, fov: 30, nose: 22, D: 78, sx: 4.35, sy: 0, tilt: 27.6, level: 84, lift: 300, sink: 270, clouds: 1, k: 0.025, sky: [[0, 51.7, 73], [58, 72, 86], [101.7, 100.05, 93.05]], ...P.A };
// jet-local -> world, as the ride sets it (rotation order YXZ: heading, pitch, roll)
const jetLocal = (j, [x, y, z]) => {
  const cr = Math.cos(j.roll), sr = Math.sin(j.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr];
  const cp = Math.cos(j.pitch), sp = Math.sin(j.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const ch = Math.cos(j.heading), sh = Math.sin(j.heading); [x, z] = [x * ch + z * sh, -x * sh + z * ch];
  return [x, y, z];
};
export const j1 = { frames: 112, table: null, p: null };
{
  const N = 112, LEN = 315.2, inv = (s) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (kd.jetPose(m).s < s) lo = m; else hi = m; } return (lo + hi) / 2; };
  const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, at = (f) => { const p = inv((A.m1 - (A.vj * (N - f)) / 60) / LEN); return [p, kd.jetPose(p)]; };
  const [, e] = at(N - 2), [, e0] = at(N - 3), d = unit([e.x - e0.x, e.y - e0.y, e.z - e0.z]), w = jetLocal(e, A.wing), end = [e.x + w[0], e.y + w[1], e.z + w[2]];
  const hd = Math.atan2(d[0], d[2]) + A.yaw * DEG, el = A.up * DEG, look = [Math.sin(hd) * Math.cos(el), Math.sin(el), Math.cos(hd) * Math.cos(el)];
  // Frame 0 reproduces the last frame of Ksig (jet from behind, small, just right of centre, right wing low): the camera
  // starts A.D m behind the jet along the lens axis, A.sx m to its left, and flies one straight line at constant speed to
  // the wing. The jet is flown film-side on the ride's own track, lifted A.lift m into clear sky (no island in frame), with
  // extra bank that rolls out in one direction as the camera closes.
  const right = [-Math.cos(hd), 0, Math.sin(hd)], upv = [-Math.sin(hd) * Math.sin(el), Math.cos(el), -Math.cos(hd) * Math.sin(el)];
  const [, s0] = at(0), c0 = [s0.x, s0.y, s0.z].map((v, i) => v - look[i] * A.D - right[i] * A.sx - upv[i] * A.sy);
  const sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  j1.p = []; j1.table = []; j1.jet = [];
  for (let f = 0; f <= N + 10; f++) {
    // One ease in the closing move: the camera's offset from the jet runs along the same straight relative line as a
    // constant-speed close, but the distance left shrinks by the same fraction every frame (A.k per table frame at the start),
    // so the jet grows at an even rate on screen from the first frame; in metres the close is fastest on frame 0.
    const x = f / (N - 2), e1 = Math.exp(-A.k * (N - 2)), g = (N - 2) * (x <= 1 ? (1 - Math.exp(-A.k * f)) / (1 - e1) : 1 + ((A.k * e1) / (1 - e1)) * (f - (N - 2)));
    const [, Jg] = at(g), [, Jf] = at(f), pos = c0.map((v, i) => v + ((end[i] - v) * g) / (N - 2) - [Jg.x, Jg.y, Jg.z][i] + [Jf.x, Jf.y, Jf.z][i]); const lift = A.lift - A.sink * sm(f / (N - 2)); pos[1] += lift;
    const [p, J] = at(f), lv = 1 - (1 - Math.min(1, f / A.level)) ** 2, roll = J.roll + (A.tilt * DEG - s0.roll) * (1 - lv); // levelling starts at full rate on frame 0 and eases out
    j1.p.push(p); j1.jet.push({ pos: [J.x, J.y + lift, J.z], rot: [J.pitch + A.nose * DEG * (1 - lv), J.heading, roll] });
    j1.table.push({ pos, target: pos.map((v, i) => v + look[i] * 8), fov: A.fov, roll: 0, near: 0.05 });
  }
  j1.sky = A.sky; j1.hide = ["player-location-arrow", "village-weather", ...(A.clouds ? [] : ["env-clouds"])];
  j1.lint = check(j1.table, 60, undefined, "j1");
}
// j2 (Korea, day, 9 beats): ONE straight line east along the promenade (z = 12), lens level and never turning. It opens
// under the jet's wing, off the west rim: the wing's trailing edge lifts across the frame (the real ride's jet, flown over
// the lens film-side) and Korea is behind it, lying flat as white paper against the sky. SEOUL stands up in 6 m paper
// letters across the path, one letter per sixteenth, the last on the bar line (frame 0), so the whole word is standing
// when the wing clears. Pop-up moment: the standing world spreads
// from Sungnyemun in beat steps (the gate behind the letters on beat 1, the ground under the letters on beat 2), then
// floods the whole district on the next bar line as the camera goes through the arch (tunnel 1.8 wide, crown 1.85).
// The camera flies through the O-U gap at 3 m and sinks to 1.1 m for the arch without tilting.
const B = { v: 26, x0: -86, z: 12, y: [3, 1.1], sink: [-47, -42.3], title: -46, gate: [-38, 12], steps: [[28, 7.5], [56, 11.5]], flood: [112, [26, 50, 110, 260]], slow: [120, 100, 9], arc: [1e4, 40, 0], crest: { len: 22, c: 0.88, slope: 0.382, fov: 68 }, flock: [-2.5, 5.1],
  jet: { off: [0.7, -0.6, 0], v: 12, at: [-2.4, 0, -1.26], pitch: 75, heading: 90 }, ...P.B };
export const j2 = { frames: 446, table: null, radii: null, jet: null, title: { x: B.title, z: B.z, from: -35 }, centre: B.gate };
{
  const N = 446, y = (x) => B.y[0] + (B.y[1] - B.y[0]) * kd.smooth((x - B.sink[0]) / (B.sink[1] - B.sink[0]));
  // One ease: from table frame B.slow[0] the run slows evenly over B.slow[1] frames to B.slow[2] m/s and holds it.
  const [f0, span, v1] = B.slow, dOf = (f) => { const g = Math.min(Math.max(f - f0, 0), span); return (B.v * Math.min(f, f0) + B.v * g - ((B.v - v1) * g * g) / (2 * span) + v1 * Math.max(0, f - f0 - span)) / 60; };
  // Plan: east along z = 12 through the letters, the arch and the first of the promenade, then ONE left arc (B.arc: run, radius,
  // degrees) onto a straight north-east line across the plaza between the DDP hall and the convenience store, into the market
  // street on the diagonal and over the gap between the second and third stalls.
  const plan = lineArc(B.x0, B.z, Math.PI / 2, B.arc[0], B.arc[1], B.arc[2] * DEG);
  // The crest (exit to korea-night): over the last B.crest.len m of the run the path rises out of the market and over the stall
  // roofs, tops out at u = c and is already dropping at korea-night's slope on the last delivered frame (table frame N - 2);
  // the lens pitches down once, level to that slope, and the lens opens from 62 to B.crest.fov. Past the last frame it carries on straight.
  const K = B.crest, D1 = dOf(N - 2), kk = (K.slope * K.len) / (1 - K.c), rise = (u) => (u <= 1 ? kk * ((K.c * u * u) / 2 - (u * u * u) / 3) : kk * (K.c / 2 - 1 / 3) - K.slope * K.len * (u - 1));
  j2.end = null;
  j2.table = []; j2.radii = []; j2.jet = []; j2.spring = [];
  for (let f = 0; f <= N + 10; f++) {
    const d = dOf(f), a = plan(d), uc = Math.max(0, (d - (D1 - K.len)) / K.len), w = kd.smooth(Math.min(1, uc)), pitch = -Math.atan(K.slope) * w;
    const x = a.x, pos = [a.x, y(B.x0 + d) + rise(uc), a.z];
    j2.table.push({ pos, target: [pos[0] + Math.sin(a.h) * Math.cos(pitch) * 8, pos[1] + Math.sin(pitch) * 8, pos[2] + Math.cos(a.h) * Math.cos(pitch) * 8], fov: 62 + (K.fov - 62) * w, roll: 0, near: 0.05 });
    if (f === N - 2) { const b = plan(d + 0.01), vh = (dOf(f + 1) - dOf(f - 1)) * 30; j2.end = { heading: a.h, vel: [Math.sin(b.h) * vh, -K.slope * vh, Math.cos(b.h) * vh] }; }
    // Ink is a STEP: the radius jumps in one frame on a beat (steps) and then on every eighth (flood); never eased.
    let r = 0; for (const [at, to] of B.steps) if (f >= at) r = to;
    if (f >= B.flood[0]) r = B.flood[1][Math.min(B.flood[1].length - 1, Math.floor((f - B.flood[0]) / (27.905 / 2)))];
    j2.radii.push(r);
    // Height springs (film-side, shots/j2.mjs): the ring that took ink on the last step stands up over 12 table frames
    // with popup.mjs's own back-out (8% overshoot); everything inside the previous radius is already standing.
    if (f && r !== j2.radii[f - 1]) { j2.stepAt = f; j2.prevR = j2.radii[f - 1]; }
    const u = Math.min(1, ((f - (j2.stepAt ?? -99)) + 2) / 12) - 1;
    j2.spring.push({ prev: j2.prevR ?? 0, k: +(0.14 + 0.86 * (1 + 2.5 * u * u * u + 1.5 * u * u)).toFixed(4) });
    // the jet (centre of its vehicle group): its right wing just over the lens on frame 0, then away ahead and up at `vel` relative to the camera
    // The jet climbs steeply across the lens, belly toward the camera: the wing's underside fills the frame on frame 0
    // and its trailing edge travels up the frame as the jet climbs away along its own nose.
    const t = f / 60, J = { heading: B.jet.heading * DEG, pitch: -B.jet.pitch * DEG, roll: 0 }, wg = jetLocal(J, B.jet.at), n = jetLocal(J, [0, 0, 1]);
    j2.jet.push({ pos: [0, 1, 2].map((i) => pos[i] + B.jet.off[i] - wg[i] + n[i] * B.jet.v * t), rot: [J.pitch, J.heading, J.roll] });
  }
  j2.lint = check(j2.table, 60, undefined, "j2");
  // Film-only placement of the site's villagers along the north-east line (both sides, facing it): path distances.
  j2.crowd = Array.from({ length: 14 }, (_, i) => { const a = plan(54 + i * 3.3), s = i % 2 ? 1 : -1, off = 1.7 + (i % 3) * 0.25;
    return [a.x + Math.cos(a.h) * off * s, a.z - Math.sin(a.h) * off * s, a.h + (s > 0 ? -1 : 1) * Math.PI / 2]; });
  // The pocket park's pigeons (KoreaPlaza FLOCKS) lift when the player is near: the hidden player is put beside them from the
  // table frame at which the lens is 6 m short of them, so the flock goes up as the camera arrives.
  j2.flock = { at: B.flock, from: j2.table.findIndex((c) => c.pos[0] > B.flock[0] - 6) };
}
if (process.argv[1]?.endsWith("korea-day-paths.mjs")) for (const [n, s] of [["j1", j1], ["j2", j2]]) console.log(n, JSON.stringify(s.lint), s.table[0].pos.map((v) => +v.toFixed(1)), s.table[s.frames].pos.map((v) => +v.toFixed(1)));
j1.hour = A.hour;
