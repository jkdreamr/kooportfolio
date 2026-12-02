// Camera tables (60 fps) for j1 and j2: one unbroken move from the Home runway, into the journey's own fog veil (the world
// swaps behind it), out over Korea and down onto the Han. Each shot is a straight line plus ONE arc, level horizon, lens along
// the direction of travel, constant speed; both pass harness/steady.mjs check(). The join between j1 and j2 is a full-veil frame.
// Assembly (60 fps frame sequences, PNG f000000.png..., rendered with `npm run dev -- --port 5199` running; SwiftShader
// because llvmpipe stalls on these shots). Tables hold frames + 10, so --to frames+8 gives the 8 handle frames:
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j1.mjs --w 960 --h 540 --fps 60 --to 231   -> film/out/j1_960x540_60
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j2.mjs --w 960 --h 540 --fps 60 --to 231   -> film/out/j2_960x540_60
//   FILM_GL=swiftshader node film/harness/render.mjs film/shots/j3.mjs --w 960 --h 540 --fps 60 --to 120   -> film/out/j3_960x540_60
// (finals: same commands with --w 3840 --h 2160). No fragment stepping: each shot is one continuous take, frames 0..N-1.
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
// j1 (Home): low behind the jet at about the ride's real speed, on the jet's own track a fixed distance behind it (runway
// line, its ONE left veer, straight on) and a fixed height above it, the lens holding the jet at one fixed place in frame
// with the ground under it. The fog veil starts closing as the island edge passes (f118) (film-side, see __kd.veil). Wing dome wipe
// (launch-films device 8): over the last 14 frames the camera closes on the right wing until its upper surface, rising
// from the bottom edge (fast, then flattening), fills the lens 0.18 above it; j2 begins under it.
const A = { back: 7, up: 4.2, look: 0.5, p0: 0.045, m1: 46, wipe: 14, tip: 40, wing: [-3, 0.055 + 0.15, -1.26], dip: 56, ...P.A };
const RING = { intake: [2.25, -0.45, 0.875], dir: [-0.22, 0.2, 1], d0: 0.04, rate: 0.055, aim: [0.4, -0.1, 0.4], aim0: 9999, aimLen: 120, lantern: 109, R: 1.6, ...P.RING };
const veilIn = (f) => kd.smooth((f - 118) / 72), veilOut = (f) => 1 - kd.smooth((f - 6) / 24); // full veil on the first 3 delivered frames, then the rim comes out of it
// jet-local -> world, as the ride sets it (rotation order YXZ: heading, pitch, roll)
const jetLocal = (j, [x, y, z]) => {
  const cr = Math.cos(j.roll), sr = Math.sin(j.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr];
  const cp = Math.cos(j.pitch), sp = Math.sin(j.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const ch = Math.cos(j.heading), sh = Math.sin(j.heading); [x, z] = [x * ch + z * sh, -x * sh + z * ch];
  return [x, y, z];
};
export const j1 = { frames: 223, table: null, p: null };
{
  const LEN = 315.2, inv = (s) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (kd.jetPose(m).s < s) lo = m; else hi = m; } return (lo + hi) / 2; };
  const s0 = kd.jetPose(A.p0).s, s1 = A.m1 / LEN, j0 = kd.jetPose(0), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  j1.p = []; j1.table = [];
  for (let f = 0; f <= 233; f++) {
    const s = s0 + ((s1 - s0) * f) / 223, pj = inv(s), j = kd.jetPose(pj), m = s * LEN - A.back, c = m > 0 ? kd.jetPose(inv(m / LEN)) : { x: j0.x, z: j0.z + m };
    const chase = [c.x, j.y + A.up, c.z], dir0 = unit([j.x - chase[0], j.y + A.look - chase[1], j.z - chase[2]]);
    // end of the wipe: just above the wing, lens dipped `dip` degrees into its (nose-up) surface on the heading it already has
    const w = jetLocal(j, A.wing), end = [j.x + w[0], j.y + w[1], j.z + w[2]], hz = Math.hypot(dir0[0], dir0[2]), el = -(A.dip * DEG + j.pitch), dir1 = [(dir0[0] / hz) * Math.cos(el), Math.sin(el), (dir0[2] / hz) * Math.cos(el)];
    const u = Math.max(0, Math.min(1, (f - (223 - A.wipe)) / A.wipe)), g = 1 - (1 - u) ** 2.5, t = kd.smooth((f - (223 - A.tip)) / A.tip);
    const pos = chase.map((v, i) => v + (end[i] - v) * g), dir = unit(dir0.map((v, i) => v + (dir1[i] - v) * t));
    j1.p.push(pj); j1.table.push({ pos, target: pos.map((v, i) => v + dir[i] * 8), fov: 62, roll: 0, near: 0.05, veil: veilIn(f) });
  }
  // Ring chain (film/RINGS.md), ONE take, no cut: the lens looks aft into the right engine's intake (film-only black fan,
  // __kd.fan) from a point pulling straight out ahead of it at a constant rate for the whole shot, level, so the picture
  // opens on black, holds the spinning fan, then the nacelle, wing and whole jet with the ground rushing away under them,
  // over the trestle and island edge and into the veil. The aim glides once from the intake to the fuselage.
  j1.intake = RING.intake; j1.chase = j1.table;
  j1.table = j1.p.map((pj, f) => {
    const j = kd.jetPose(pj), ch = Math.cos(j.heading), sh = Math.sin(j.heading), n = Math.hypot(...RING.dir), d = RING.d0 + RING.rate * f;
    const I = jetLocal(j, RING.intake), C = jetLocal(j, RING.aim), u = kd.smooth((f - RING.aim0) / RING.aimLen), l = RING.dir.map((v) => (v / n) * d);
    const pos = [j.x + I[0] + l[0] * ch + l[2] * sh, j.y + I[1] + l[1], j.z + I[2] - l[0] * sh + l[2] * ch];
    return { pos, target: I.map((v, i) => [j.x, j.y, j.z][i] + v + (C[i] - v) * u), fov: 62, roll: 0, near: 0.01, veil: veilIn(f) };
  });
  j1.lint = check(j1.table, 60, undefined, "j1");
}
// j2 (Korea): ONE straight line. Out of the veil just off the rim, over the lip of the Han waterfall, through the lantern
// gate and the canal, flat along the river past the ferry, through the fountain and under the bridge.
const B = { v: 26, x0: 106, z0: 43.66, slope: 0.107, p0: 0.86, ...P.B };
export const j2 = { frames: 223, table: null, p: null };
{
  const n = Math.hypot(1, B.slope), h = Math.atan2(-1, -B.slope), X = (x) => (B.x0 - x) * n; // distance at which the line reaches x
  const yk = P.By ?? [[-10, 9.6], [X(84), -0.3], [X(77), -1.25], [X(60), -1.25], [X(40), -1.05], [X(2), -1.05], [X(-6), -0.2], [X(-12), 1.2]];
  j2.table = table((d) => ({ x: B.x0 - d / n, z: B.z0 - (d / n) * B.slope, h }), height(yk), { frames: 223, v: B.v, fov: 62 });
  j2.table.forEach((c, f) => { c.veil = veilOut(f); });
  j2.p = j2.table.map((_, f) => B.p0 + f / 60 / 18); // the jet on its real final approach, at the ride's real rate
  // Ring chain: the shot ends under the real bridge deck (x 13..7). A film-only dark block under the deck between the piers
  // (the deck's own shadow, fading in as the lens closes on it) takes the lens for the last 3 delivered frames.
  j2.cover = { box: [[7, 10.6], [-3, 0.3], [29.7, 36.3]], fade: [198, 212] };
  j2.table.forEach((c, f) => { c.cover = kd.smooth((f - j2.cover.fade[0]) / (j2.cover.fade[1] - j2.cover.fade[0])); });
  j2.lint = check(j2.table, 60, undefined, "j2");
}
// j3 (Korea): one straight line west along the roof row: red hall, palace, then down onto the first hanok ridge until it fills the lens. Same heading j2 ends on.
const C = { v: 27, x0: 14, z0: -20.2, z1: -16.9, tilt: -0.55, crab: 0, ...P.C }; // crab (deg): lens held a constant angle off the line
export const j3 = { frames: 112, table: null };
{
  const h = Math.atan2(-50, C.z1 - C.z0), yk = P.Cy ?? [[0, 12.5], [10, 11.5], [16, 8.6], [23, 7.8], [32, 8.6], [40, 8.6], [51.5, 6.4], [60, 6.4]];
  j3.table = table((d) => ({ x: C.x0 + Math.sin(h) * d, z: C.z0 + Math.cos(h) * d, h }), height(yk), { frames: 112, v: C.v, fov: 62, tilt: C.tilt, win: 1.1, crab: C.crab * DEG });
  // Ring chain close: a film-only red paper lantern hangs on the line at the camera's position on frame RING.lantern. The
  // lens comes up off the roofs onto it (one pitch move), holds it at frame centre and flies into its glow.
  {
    const L = j3.table[RING.lantern].pos.slice(), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
    j3.lantern = { pos: L, R: RING.R };
    let hold = null;
    j3.table.forEach((c, f) => {
      const to = L.map((v, i) => v - c.pos[i]), dist = Math.hypot(...to), d0 = unit(c.target.map((v, i) => v - c.pos[i]));
      if (f <= RING.lantern && dist > 0.6) hold = unit(to);
      const u = kd.smooth((f - 30) / 66), dir = unit(d0.map((v, i) => v + (hold[i] - v) * u));
      c.target = c.pos.map((v, i) => v + dir[i] * 8);
    });
  }
  j3.lint = check(j3.table, 60, undefined, "j3");
}
if (process.argv[1]?.endsWith("korea-day-paths.mjs")) {
  console.log("j3", JSON.stringify(j3.lint));
  for (const [n, s] of [["j1", j1], ["j2", j2]]) {
    console.log(n, JSON.stringify(s.lint));
    for (let f = 0; f <= 223; f += 223 / 12) { const i = Math.round(f), c = s.table[i], j = kd.ridePose(s.p[i]), h = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
      const dx = j.x - c.pos[0], dz = j.z - c.pos[2], fw = dx * Math.sin(h) + dz * Math.cos(h), rt = -(dx * Math.cos(h) - dz * Math.sin(h));
      console.log(i, "p", s.p[i].toFixed(3), "cam", c.pos.map((v) => v.toFixed(0)).join(","), "h", (h / DEG).toFixed(0), "jet fwd", fw.toFixed(0), "right", rt.toFixed(0), "dy", (j.y - c.pos[1]).toFixed(1)); }
  }
}
