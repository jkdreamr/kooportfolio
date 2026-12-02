// Camera tables (60 fps) for j1 and j2: one unbroken move from the Home runway, into the journey's own fog veil (the world
// swaps behind it), out over Korea and down onto the Han. Each shot is a straight line plus ONE arc, level horizon, lens along
// the direction of travel, constant speed; both pass harness/steady.mjs check(). The join between j1 and j2 is a full-veil frame.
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
function table(plan, y, { frames, v, fov, handles = 10, ahead = 8, tilt = 0, win = 0.75 }) {
  const out = [];
  for (let f = 0; f <= frames + handles; f++) {
    const d = (v * f) / 60, a = plan(d), y0 = y(d), slope = (y(d + win * v / 2) - y(d - win * v / 2)) / (win * v); // slope averaged over `win` seconds
    out.push({ pos: [a.x, y0, a.z], target: [a.x + Math.sin(a.h) * ahead, y0 + (slope + tilt) * ahead, a.z + Math.cos(a.h) * ahead], fov, roll: 0, near: 0.05 });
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
// j1 (Home): behind the centred jet on the runway line, then ONE left arc cut inside the jet's own veer (radius 60 so the yaw
// stays under 40 deg/s), then straight on along its cross leg while the jet climbs ahead and peels right into the veil.
// The camera flies the jet's own height profile, a fixed distance behind it.
const A = { back: 8, k: 0.9, up: 2.6, R: 55, tilt: -0.1, p0: 0.045, p1: 0.44, ...P.A };
export const j1 = { frames: 223, table: null, p: null };
{
  const LEN = 315.2, corner = 30 + 25 * Math.tan(Math.PI / 6), tan = A.R * Math.tan(Math.PI / 6);
  const inv = (s) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (kd.jetPose(m).s < s) lo = m; else hi = m; } return (lo + hi) / 2; };
  const s0 = kd.jetPose(A.p0).s, s1 = kd.jetPose(A.p1).s, vj = ((s1 - s0) * LEN) / (223 / 60), v = vj * A.k, j0 = kd.jetPose(A.p0);
  const plan = lineArc(j0.x, j0.z - A.back, 0, A.back + corner - tan - s0 * LEN, A.R, -Math.PI / 3);
  const y = (d) => kd.jetPose(inv(Math.max(s0, s0 + (d / A.k - A.back - (1 / A.k - 1) * d * 0.75) / LEN))).y + A.up; // the jet's height where the lens axis meets it
  j1.table = table(plan, y, { frames: 223, v, fov: 62, tilt: A.tilt, win: 1.2 });
  j1.p = j1.table.map((_, f) => inv(s0 + ((s1 - s0) * f) / 223)); // the jet at constant speed, pulling slowly ahead of the camera
  j1.lint = check(j1.table, 60, undefined, "j1");
}
// j2 (Korea): out of the veil on one right-hand arc (radius R about C): crosses the jet's final, swings out over the rim
// east of the airport, comes in over the canal and down onto the Han, straight under the fountain bridge.
const B = { v: 48, R: 70, cx: 16, cz: 102.5, th0: 56, p0: 0.56, rate: 5, ...P.B };
const planB = (d) => { const arc = (B.th0 + 90) * DEG * B.R; if (d > arc) return { x: B.cx - (d - arc), z: B.cz - B.R, h: 1.5 * Math.PI }; const th = (B.th0 * DEG) - d / B.R; return { x: B.cx + B.R * Math.cos(th), z: B.cz + B.R * Math.sin(th), h: Math.PI - th }; };
export const j2 = { frames: 223, table: null, p: null };
{
  const dAt = (th) => (B.th0 - th) * DEG * B.R;
  const yk = P.By ?? [[0, 44], [dAt(30), 38], [dAt(-25), 12], [dAt(-45), 6.5], [dAt(-66), 0.6], [dAt(-80), -1.05], [400, -1.05]];
  j2.table = table(planB, height(yk), { frames: 223, v: B.v, fov: 62 });
  // ride progress: fast out of the veil, easing to the real rate (1/18 per second) as the jet lands
  let p = B.p0; j2.p = j2.table.map((_, f) => { const t = f / 60, r = (1 + (B.rate - 1) * (1 - kd.smooth((t - 0.5) / 1.5))) / 18; const q = p; p += r / 60; return Math.min(q, 0.97); });
  j2.lint = check(j2.table, 60, undefined, "j2");
}
// j3 (Korea): one straight line west along the roof row: red hall, palace, hanok ridges, out over the rim. Same heading j2 ends on.
const C = { v: 29, x0: 0, z0: -19.6, z1: -17.0, tilt: -0.16, ...P.C };
export const j3 = { frames: 112, table: null };
{
  const h = Math.atan2(-50, C.z1 - C.z0), yk = P.Cy ?? [[0, 8.4], [7, 7.8], [16, 8.6], [24, 8.6], [34, 4.8], [42, 4.2], [60, 4.2]];
  j3.table = table((d) => ({ x: C.x0 + Math.sin(h) * d, z: C.z0 + Math.cos(h) * d, h }), height(yk), { frames: 112, v: C.v, fov: 62, tilt: C.tilt });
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
