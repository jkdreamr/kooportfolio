// j6: the Han flight to the moon, one unbroken shot. Skim the water at constant speed, under the bridge deck
// through its middle span (piers at z 29.4 and 36.6), one climb over the north bank, then straight on over the
// district, accelerating (one ease) past the east side of N Seoul Tower's deck. The lens holds the moon for the
// whole shot. The Han line is straight in plan (33 degrees north of west, the steepest that threads the span).
// [Cities: Skylines Parklife 0:22; launch-films device 14, OP-XY 36.30-46.97]
import { check } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { PASS, J6_OUT, J6_SPEED, MOON, moonTick } from "./_rings.mjs";

const FRAMES = 342, FOV = 66, SMOOTH = 7; // SMOOTH: corner rounding, frames (sigma)
const D = [-0.839, -0.545], at = (s, y) => [10 + D[0] * s, y, 33 + D[1] * s]; // s = metres past the bridge centre
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
const END = 43; // metres past J6_OUT on the moon line at the out frame: level with the tower deck
const way = [at(-14, -1.75), at(9, -1.75), J6_OUT, J6_OUT.map((v, i) => v + (ray[i] / rl) * (END + 9))];
const cum = [0]; for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + Math.hypot(...way[i].map((v, c) => v - way[i - 1][c])));
const point = (s) => { let i = 1; while (i < way.length - 1 && cum[i] < s) i++; const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return way[i - 1].map((v, c) => v + (way[i][c] - v) * u); };
// Constant J6_SPEED to the top of the bank (t1), then constant acceleration so the out frame is END past it.
const t1 = cum[2] / J6_SPEED, T = FRAMES / 60, acc = (2 * (END - J6_SPEED * (T - t1))) / ((T - t1) * (T - t1));
if (!(acc > 0)) throw new Error("j6: no time left to accelerate");
const dist = (t) => J6_SPEED * t + (t > t1 ? 0.5 * acc * (t - t1) * (t - t1) : 0);
const N = FRAMES + HANDLE + 2, raw = Array.from({ length: N + 1 }, (_, f) => point(Math.min(dist(f / 60), cum[3])));
const w = []; for (let j = -3 * SMOOTH; j <= 3 * SMOOTH; j++) w.push(Math.exp(-(j * j) / (2 * SMOOTH * SMOOTH)));
const table = raw.map((_, f) => { const p = [0, 0, 0]; let sum = 0;
  w.forEach((g, j) => { const q = raw[Math.max(0, Math.min(N, f + j - 3 * SMOOTH))]; q.forEach((v, c) => (p[c] += v * g)); sum += g; });
  return { pos: p.map((v) => v / sum), target: MOON.centre, fov: FOV, roll: 0, near: 0.1 }; });
table.lint = check(table, 60, undefined, "j6");
table.endSpeed = J6_SPEED + acc * (T - t1);

const shot = koreaFlight({ id: "j6", frames: FRAMES, table, tick: moonTick });
shot.preroll = 1000; // a resumed render replays the whole shot
export default shot;
