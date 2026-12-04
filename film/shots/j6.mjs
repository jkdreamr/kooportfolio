// j6: the Han flight to the moon, one unbroken shot. Skim the water at constant speed, under the bridge deck
// through its middle span (piers at z 29.4 and 36.6), one climb over the north bank, then straight on over the
// district, accelerating (one ease) past the east side of N Seoul Tower's deck. The lens holds the moon for the
// whole shot. The Han line is straight in plan (33 degrees north of west, the steepest that threads the span).
// Full colour throughout (no paper, no title). Transition #11 (out): the shot ends inside the moon's disc, the
// whole frame the moon's white.
// [Cities: Skylines Parklife 0:22; launch-films device 14, OP-XY 36.30-46.97]
import { check, lint } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { PASS, J6_OUT, J6_SPEED, MOON, moonSrc } from "./_rings.mjs";
import { LEAF, LEAF_SRC, OUT } from "./j5.mjs";
import { lapsePrep } from "./_lapse.mjs";

const RIVER = 112, FRAMES = 220 + RIVER, FOV = 66, SMOOTH = 7; // SMOOTH: corner rounding, frames (sigma)
const D = [-0.839, -0.545], at = (s, y) => [10 + D[0] * s, y, 33 + D[1] * s]; // s = metres past the bridge centre
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
const RHO_END = Number(process.env.J6_RHO ?? 1.4), GROW = Number(process.env.J6_GROW ?? 0.8); // out frame: moon radius / half frame height; seconds of constant growth
const DM = rl + 16, R = MOON.radius, dOf = (rho) => R * Math.sqrt(1 + 1 / (rho * rho)), rhoOf = (d) => R / Math.sqrt(d * d - R * R);
const END = DM - dOf(RHO_END); // metres past J6_OUT on the moon line at the out frame: the moon's disc overfills the lens
// The river leg (one more bar, RIVER frames at the same speed): west down the Han just north of the ferry's lane
// (core/hanRiver FERRY_LANE_Z 40.8), low over the water, then one bend onto the line under the bridge. The lens
// starts on the bridge and its fountain and comes round to the moon by the time the old line begins.
const LANE = 37.5, BEND = [10 + D[0] * ((LANE - 33) / D[1]), -1.7, LANE], LEG = (RIVER / 60) * J6_SPEED - Math.hypot(BEND[0] - 10, BEND[2] - 33);
const AIM0 = JSON.parse(process.env.J6_AIM ?? "[0, 1.5, 22]");
const way = [[BEND[0] + LEG, -1.6, LANE], BEND, at(0, -1.75), at(9, -1.75), J6_OUT, J6_OUT.map((v, i) => v + (ray[i] / rl) * (END + 9))];
const cum = [0]; for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + Math.hypot(...way[i].map((v, c) => v - way[i - 1][c])));
const point = (s) => { let i = 1; while (i < way.length - 1 && cum[i] < s) i++; const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return way[i - 1].map((v, c) => v + (way[i][c] - v) * u); };
// Constant J6_SPEED to the top of the bank (t1), constant acceleration to th, then the last GROW seconds close on
// the moon so its disc grows on screen at a constant rate (radius linear in time) until it overfills the frame.
// acc is solved so speed is continuous at th.
const t1 = cum[4] / J6_SPEED, T = FRAMES / 60, th = T - GROW, dt = th - t1;
const hand = (a) => { const s = J6_SPEED * dt + 0.5 * a * dt * dt, d = DM - s, r0 = rhoOf(d), rate = (RHO_END - r0) / GROW;
  return { s, d, r0, rate, miss: J6_SPEED + a * dt - (rate * Math.pow(d * d - R * R, 1.5)) / (R * d) }; };
let lo = 0, hi = (2 * (END - J6_SPEED * dt)) / (dt * dt);
for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (hand(m).miss < 0) lo = m; else hi = m; }
const acc = (lo + hi) / 2, H = hand(acc);
if (!(acc > 0) || Math.abs(H.miss) > 0.01) throw new Error("j6: no moon approach solves");
const dist = (t) => t <= t1 ? J6_SPEED * t : t <= th ? cum[4] + J6_SPEED * (t - t1) + 0.5 * acc * (t - t1) * (t - t1)
  : cum[4] + DM - dOf(H.r0 + H.rate * (t - th));
const N = FRAMES + HANDLE + 2, raw = Array.from({ length: N + 1 }, (_, f) => point(Math.min(dist(f / 60), cum[5])));
const w = []; for (let j = -3 * SMOOTH; j <= 3 * SMOOTH; j++) w.push(Math.exp(-(j * j) / (2 * SMOOTH * SMOOTH)));
const table = raw.map((_, f) => { const p = [0, 0, 0]; let sum = 0;
  w.forEach((g, j) => { const q = raw[Math.max(0, Math.min(N, f + j - 3 * SMOOTH))]; q.forEach((v, c) => (p[c] += v * g)); sum += g; });
  // The lens holds the moon's centre; on the moon line the aim point slides on beyond the centre (same direction
  // from a camera on that line) so the aim never flips as the camera closes on the disc.
  const g = Math.min(1, Math.max(0, (f / 60 - t1) / (T - t1))), far = 400 * g * g * (3 - 2 * g);
  const pos = p.map((v) => v / sum), moon = MOON.centre.map((v, c) => v + (ray[c] / rl) * far);
  if (f >= RIVER) return { pos, target: moon, fov: FOV, roll: 0, near: f < 40 ? 0.03 : 0.1 };
  const u = f / RIVER, b = u * u * u * (u * (6 * u - 15) + 10), unit = (q) => { const d = q.map((v, c) => v - pos[c]), l = Math.hypot(...d); return d.map((v) => v / l); }, a0 = unit(AIM0), a1 = unit(moon);
  return { pos, target: pos.map((v, c) => v + (a0[c] + (a1[c] - a0[c]) * b) * 60), fov: FOV, roll: 0, near: f < 40 ? 0.03 : 0.1 }; });
table.lint = process.env.J6_NOLINT ? lint(table, 60) : check(table, 60, undefined, "j6");
table.hand = { acc, th, speed: J6_SPEED + acc * dt, ...H };

// In (film-only): the car doors j5 closed across the lens ride in front of it, shut on the first frame exactly as
// j5 left them, then slide open over OPEN seconds as the lens goes through.
const D0 = { open: 8 / 30, d: OUT.d, yaw: OUT.yaw, dy: LEAF.y - OUT.camY, ...LEAF };
const doorSrc = `{ const D = ${JSON.stringify(D0)}, T = window.__T, st = k.state; ${LEAF_SRC}
  if (!st.door) { const g = (st.door = new T.Group()), wall = new T.MeshBasicMaterial({ color: D.wall, toneMapped: false, fog: false });
    st.pair = [-1, 1].map((sd) => { const o = filmLeaf(T, D, sd); g.add(o); return o; });
    for (const sd of [-1, 1]) { const o = new T.Mesh(new T.BoxGeometry(6, 4, 0.06), wall); o.position.set(sd * (D.half + 3), 0, -0.13); o.frustumCulled = false; o.renderOrder = 998; g.add(o); }
    // the bench and sill j5's last frames have under the doors
    for (const [hex, w, h, d, y, z] of [["#001b45", 8, 1, 0.3, -0.38, 0.3], ["#232f3d", 8, 0.12, 0.1, 0.14, 0.05]]) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: hex, toneMapped: false, fog: false })); o.position.set(0, y, z); o.frustumCulled = false; o.renderOrder = 999; g.add(o); }
    g.name = "film-doors"; __qa.scene.add(g); }
  const u = Math.min(1, Math.max(0, (t - 1 / 30) / D.open)), c = k.cam(t), g = st.door;
  g.visible = u < 1;
  if (g.visible) { const P = new T.Vector3(...c.pos), up = new T.Vector3(0, 1, 0);
    // the door plane as j5's lens met it: square to the lens but for the yaw j5 ended with, upright in the frame
    g.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(P, new T.Vector3(...c.target), up)).multiply(new T.Quaternion().setFromAxisAngle(up, D.yaw));
    g.position.copy(P).addScaledVector(new T.Vector3(0, 0, -1).applyQuaternion(g.quaternion), D.d * (1 - 0.6 * u)).addScaledVector(up.applyQuaternion(g.quaternion), D.dy);
    st.pair.forEach((o, i) => { o.position.x = (i ? 1 : -1) * (D.half / 2 + u * D.travel); }); } }
`;
// The site's clock (ferry timetable, fountain show) is set from the film's time: the ferry is sailing east along its
// lane as the lens comes down the river, and the bridge's evening fountain show is running. The clock's last reading is
// reset with it: otherwise the first step adds the real time since the page's last own frame, which grows with resolution.
// J6_GAP (seconds) is that real time as it was in the approved 960x540 render, measured per render run from its frames:
// 0-42: 0.45, 42-84: see film/shots/_korea_night_4k.sh, 84-125: 0.6, 125-166: any (nothing there reads the clock).
const clockSrc = `{ const st = k.state, rs = __qa.scene.__r3f && __qa.scene.__r3f.root && __qa.scene.__r3f.root.getState && __qa.scene.__r3f.root.getState();
  if (rs && rs.clock && (!st.clock0 || f < 0)) { st.clock0 = true; rs.clock.elapsedTime = ${Number(process.env.J6_CLOCK ?? 13) + Number(process.env.J6_GAP ?? 0)} + Math.max(0, t); rs.clock.oldTime = performance.now(); } ${process.env.J6_PROBE ? `if (f >= 0 && !st.probed) { st.probed = true; const q = __qa.ferry(), e = rs && rs.clock ? rs.clock.elapsedTime : -1; setTimeout(() => { throw new Error("PROBE " + JSON.stringify([q, e, t])); }, 0); }` : ""} }
`;
const shot = koreaFlight({ id: "j6", frames: FRAMES, table, prep: lapsePrep, tick: new Function("t", "f", "fps", "k", clockSrc + moonSrc + doorSrc) });
shot.preroll = Number(process.env.KN_PRE ?? 2); // nothing in the shot depends on what came before
export default shot;
