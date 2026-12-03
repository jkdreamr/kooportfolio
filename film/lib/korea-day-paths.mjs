// Camera tables (60 fps) for the korea-day sequence (pop-up cut, film/POPUP.md), 279 delivered frames at 30 fps =
// j1 56 + j2 126 + j3 97. j1 -> j2 is transition #9 (the jet's wing sweeps across the lens, Korea is behind it); j2 -> j3 and
// the OUT are straight cuts. Every table is one straight line at constant speed with a level horizon and a lens that never
// turns (fixed yaw and pitch for the whole shot), and passes harness/steady.mjs check().
// Render (dev server on :5199; SwiftShader because llvmpipe stalls on Korea), then assemble with film/lib/korea-day-ring.py:
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 30 --to 56 --out film/out/p_j1
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 30 --to 126 --out film/out/p_j2
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j3.mjs --w 960 --h 540 --fps 30 --to 97 --out film/out/p_j3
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
const A = { m1: 86, vj: 16, wing: [3, 0.42, -0.6], yaw: 0, up: -24, fov: 30, nose: 22, D: 78, sx: 4.35, sy: 0, tilt: 27.6, level: 84, lift: 300, ease: 0.6, sky: [[0, 51.7, 73], [58, 72, 86], [101.7, 100.05, 93.05]], ...P.A };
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
    // constant-speed close, but (1 + ease)x as fast on frame 0 and (1 - ease)x on the last, so the jet visibly grows from the first frame.
    const x = f / (N - 2), g = (N - 2) * (x <= 1 ? (1 + A.ease) * x - A.ease * x * x : 1 + (1 - A.ease) * (x - 1));
    const [, Jg] = at(g), [, Jf] = at(f), pos = c0.map((v, i) => v + ((end[i] - v) * g) / (N - 2) - [Jg.x, Jg.y, Jg.z][i] + [Jf.x, Jf.y, Jf.z][i]); pos[1] += A.lift;
    const [p, J] = at(f), roll = J.roll + (A.tilt * DEG - s0.roll) * (1 - sm(f / A.level));
    j1.p.push(p); j1.jet.push({ pos: [J.x, J.y + A.lift, J.z], rot: [J.pitch + A.nose * DEG * (1 - sm(f / A.level)), J.heading, roll] });
    j1.table.push({ pos, target: pos.map((v, i) => v + look[i] * 8), fov: A.fov, roll: 0, near: 0.05 });
  }
  j1.sky = A.sky;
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
const B = { v: 26, x0: -86, z: 12, y: [3, 1.1], sink: [-47, -42.3], title: -46, gate: [-38, 12], steps: [[28, 7.5], [56, 11.5]], flood: [112, [26, 50, 110, 260]], slow: [180, 14],
  jet: { off: [0.7, -0.6, 0], v: 12, at: [-2.4, 0, -1.26], pitch: 75, heading: 90 }, ...P.B };
export const j2 = { frames: 252, table: null, radii: null, jet: null, title: { x: B.title, z: B.z, from: -35 }, centre: B.gate };
{
  const N = 252, y = (x) => B.y[0] + (B.y[1] - B.y[0]) * kd.smooth((x - B.sink[0]) / (B.sink[1] - B.sink[0]));
  // One ease at the end: from table frame B.slow[0] the run slows evenly to B.slow[1] m/s by the last frame (j3's speed), into the market cloth.
  const [f0, v1] = B.slow, span = N - 2 - f0, xOf = (f) => { const g = Math.min(Math.max(f - f0, 0), span); return B.x0 + (B.v * Math.min(f, f0) + B.v * g - ((B.v - v1) * g * g) / (2 * span) + v1 * Math.max(0, f - (N - 2))) / 60; };
  j2.table = []; j2.radii = []; j2.jet = []; j2.spring = [];
  for (let f = 0; f <= N + 10; f++) {
    const x = xOf(f), pos = [x, y(x), B.z];
    j2.table.push({ pos, target: [x + 8, pos[1], B.z], fov: 62, roll: 0, near: 0.05 });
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
}
// j3 (Korea, day): ONE straight line east at 2 m, lens level: down the lane between the hanok roofs (Bukchon), out past the
// school trip and the shop fronts, and on along the market street with the stalls on the left. Still moving on the last
// frame (straight cut out; korea-night picks up the time-lapse).
const C = { v: 14, from: [-10.45, -12.51], to: [30, -12.9], y: 1.1, ...P.C };
export const j3 = { frames: 194, table: null };
{
  const L = Math.hypot(C.to[0] - C.from[0], C.to[1] - C.from[1]), ux = (C.to[0] - C.from[0]) / L, uz = (C.to[1] - C.from[1]) / L;
  j3.table = table((d) => ({ x: C.from[0] + ux * d, z: C.from[1] + uz * d, h: Math.atan2(ux, uz) }), () => C.y, { frames: 194, v: C.v, fov: 62 });
  for (const c of j3.table) c.near = 0.05; // as j2: the villager's back is 0.2 m from the lens at the join
  j3.lint = check(j3.table, 60, undefined, "j3");
  // The join j2 -> j3: a striped market cloth hangs across the way and runs out over the paving toward the lens (film-only,
  // lib/korea-day.js cloth(), in the market's two awning colours). j2 ends W.d m short of it at j3's speed; j3 opens one frame's
  // travel nearer the same cloth, so it fills the frame for 3 delivered frames either side of the cut; then its two halves slide apart ahead of the lens.
  const W = { d: 2.67, part: [1.48, 0.42], ...P.W }, last = j2.table[250].pos;
  j2.cloth = { at: [last[0] + W.d, last[2]], dir: [1, 0] };
  const d3 = W.d - C.v / 30;
  j3.cloth = { at: [C.from[0] + ux * d3, C.from[1] + uz * d3], dir: [ux, uz] };
  j3.gap = j3.table.map((_, i) => +(W.part[1] * Math.max(0, W.part[0] - (d3 - (C.v * i) / 60))).toFixed(3));
  j3.dir = [ux, uz]; j3.from = C.from;
}
if (process.argv[1]?.endsWith("korea-day-paths.mjs")) for (const [n, s] of [["j1", j1], ["j2", j2], ["j3", j3]]) console.log(n, JSON.stringify(s.lint), s.table[0].pos.map((v) => +v.toFixed(1)), s.table[s.frames].pos.map((v) => +v.toFixed(1)));
j1.hour = A.hour;
