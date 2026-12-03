// j6: the Han flight to the moon, one unbroken shot. Skim the water at constant speed, under the bridge deck
// through its middle span (piers at z 29.4 and 36.6), one climb over the north bank, then straight on over the
// district, accelerating (one ease) past the east side of N Seoul Tower's deck. The lens holds the moon for the
// whole shot. The Han line is straight in plan (33 degrees north of west, the steepest that threads the span).
// Full colour throughout (no paper, no title). Transition #11 (out): the shot ends inside the moon's disc, the
// whole frame the moon's white.
// [Cities: Skylines Parklife 0:22; launch-films device 14, OP-XY 36.30-46.97]
import { check } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { PASS, J6_OUT, J6_SPEED, MOON, moonSrc } from "./_rings.mjs";

const FRAMES = 342, FOV = 66, SMOOTH = 7; // SMOOTH: corner rounding, frames (sigma)
const D = [-0.839, -0.545], at = (s, y) => [10 + D[0] * s, y, 33 + D[1] * s]; // s = metres past the bridge centre
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
const RHO_END = Number(process.env.J6_RHO ?? 1.4), GROW = Number(process.env.J6_GROW ?? 0.8); // out frame: moon radius / half frame height; seconds of constant growth
const DM = rl + 16, R = MOON.radius, dOf = (rho) => R * Math.sqrt(1 + 1 / (rho * rho)), rhoOf = (d) => R / Math.sqrt(d * d - R * R);
const END = DM - dOf(RHO_END); // metres past J6_OUT on the moon line at the out frame: the moon's disc overfills the lens
const way = [at(-14, -1.75), at(9, -1.75), J6_OUT, J6_OUT.map((v, i) => v + (ray[i] / rl) * (END + 9))];
const cum = [0]; for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + Math.hypot(...way[i].map((v, c) => v - way[i - 1][c])));
const point = (s) => { let i = 1; while (i < way.length - 1 && cum[i] < s) i++; const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return way[i - 1].map((v, c) => v + (way[i][c] - v) * u); };
// Constant J6_SPEED to the top of the bank (t1), constant acceleration to th, then the last GROW seconds close on
// the moon so its disc grows on screen at a constant rate (radius linear in time) until it overfills the frame.
// acc is solved so speed is continuous at th.
const t1 = cum[2] / J6_SPEED, T = FRAMES / 60, th = T - GROW, dt = th - t1;
const hand = (a) => { const s = J6_SPEED * dt + 0.5 * a * dt * dt, d = DM - s, r0 = rhoOf(d), rate = (RHO_END - r0) / GROW;
  return { s, d, r0, rate, miss: J6_SPEED + a * dt - (rate * Math.pow(d * d - R * R, 1.5)) / (R * d) }; };
let lo = 0, hi = (2 * (END - J6_SPEED * dt)) / (dt * dt);
for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (hand(m).miss < 0) lo = m; else hi = m; }
const acc = (lo + hi) / 2, H = hand(acc);
if (!(acc > 0) || Math.abs(H.miss) > 0.01) throw new Error("j6: no moon approach solves");
const dist = (t) => t <= t1 ? J6_SPEED * t : t <= th ? cum[2] + J6_SPEED * (t - t1) + 0.5 * acc * (t - t1) * (t - t1)
  : cum[2] + DM - dOf(H.r0 + H.rate * (t - th));
const N = FRAMES + HANDLE + 2, raw = Array.from({ length: N + 1 }, (_, f) => point(Math.min(dist(f / 60), cum[3])));
const w = []; for (let j = -3 * SMOOTH; j <= 3 * SMOOTH; j++) w.push(Math.exp(-(j * j) / (2 * SMOOTH * SMOOTH)));
const table = raw.map((_, f) => { const p = [0, 0, 0]; let sum = 0;
  w.forEach((g, j) => { const q = raw[Math.max(0, Math.min(N, f + j - 3 * SMOOTH))]; q.forEach((v, c) => (p[c] += v * g)); sum += g; });
  // The lens holds the moon's centre; on the moon line the aim point slides on beyond the centre (same direction
  // from a camera on that line) so the aim never flips as the camera closes on the disc.
  const g = Math.min(1, Math.max(0, (f / 60 - t1) / (T - t1))), far = 400 * g * g * (3 - 2 * g);
  return { pos: p.map((v) => v / sum), target: MOON.centre.map((v, c) => v + (ray[c] / rl) * far), fov: FOV, roll: 0, near: 0.1 }; });
table.lint = check(table, 60, undefined, "j6");
table.hand = { acc, th, speed: J6_SPEED + acc * dt, ...H };

const shot = koreaFlight({ id: "j6", frames: FRAMES, table, tick: new Function("t", "f", "fps", "k", moonSrc) });
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
