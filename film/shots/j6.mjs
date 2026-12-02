// j6: the Han flight to the moon, one unbroken shot. Skim the water at constant speed, under the bridge deck
// through its middle span (piers at z 29.4 and 36.6), one climb over the north bank, then straight on over the
// district, accelerating (one ease) past the east side of N Seoul Tower's deck. The lens holds the moon for the
// whole shot. The Han line is straight in plan (33 degrees north of west, the steepest that threads the span).
// Pop-up book (film/POPUP.md): the river and bridge are the standing world; the district beyond the north bank lies
// flat and white until the wave steps across it on beats 5, 6 and 7 of the shot, SEOUL stands up in paper letters, complete on
// the bar line (beat 8), N Seoul Tower rises on beat 9, and the wave runs out on beat 10. Transition #11 (out): the
// shot ends inside the moon's disc, the whole frame the moon's white.
// [Cities: Skylines Parklife 0:22; launch-films device 14, OP-XY 36.30-46.97]
import { check } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { PASS, J6_OUT, J6_SPEED, MOON, moonSrc } from "./_rings.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";

const FRAMES = 342, FOV = 66, SMOOTH = 7; // SMOOTH: corner rounding, frames (sigma)
const D = [-0.839, -0.545], at = (s, y) => [10 + D[0] * s, y, 33 + D[1] * s]; // s = metres past the bridge centre
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
const END = Number(process.env.J6_END ?? 59.2); // metres past J6_OUT on the moon line at the out frame: 0.2 m off the moon's face, it fills the lens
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
  // The lens holds the moon's centre; on the moon line the aim point slides on beyond the centre (same direction
  // from a camera on that line) so the aim never flips as the camera closes on the disc.
  const g = Math.min(1, Math.max(0, (f / 60 - t1) / (T - t1))), far = 400 * g * g * (3 - 2 * g);
  return { pos: p.map((v) => v / sum), target: MOON.centre.map((v, c) => v + (ray[c] / rl) * far), fov: FOV, roll: 0, near: 0.1 }; });
table.lint = check(table, 60, undefined, "j6");
table.endSpeed = J6_SPEED + acc * (T - t1);

// Beats in table frames: the sequence cuts to this shot 3 frames in, on a bar line (sequence frame 223).
const BEAT = 27.905, B0 = 6, beat = (n) => B0 + BEAT * n, EASE = 10;
export const POP = { centre: [20.4, 39.8], ground: Number(process.env.J6_GROUND ?? 0), soft: 0.4,
  steps: [[0, 50], [beat(5), 60], [beat(6), 70], [beat(7), 80], [beat(9), 100], [beat(10), 400]], off: beat(10) + EASE,
  title: { id: "seoul", text: "SEOUL", at: [Number(process.env.J6_TX ?? -30.3), Number(process.env.J6_TY ?? 0), Number(process.env.J6_TZ ?? -26)], heading: Math.atan2(-ray[0], -ray[2]), height: Number(process.env.J6_TH ?? 14) }, from: beat(7) };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const radii = Array.from({ length: N + 1 }, (_, f) => { let r = POP.steps[0][1];
  for (let i = 1; i < POP.steps.length; i++) r += (POP.steps[i][1] - POP.steps[i - 1][1]) * (f < POP.steps[i][0] ? 0 : easeOut((f - POP.steps[i][0]) / EASE)); return +r.toFixed(3); });
const popSrc = `{ const F = Math.max(0, Math.round(t * 60)), RR = ${JSON.stringify(radii)}, P = ${JSON.stringify(POP)};
  if (!k.state.title) { k.state.title = true; window.__letters.add(P.title); }
  if (F >= P.off) window.__popup.off(); else window.__popup.set({ centre: P.centre, radius: RR[Math.min(RR.length - 1, F)], soft: P.soft, ground: P.ground });
  window.__letters.pop(P.title.id, (t * 60 - P.from) / ${BEAT / 4}); }`;
// The river and its bed (everything wholly below the flight line) stay the real world: never paper.
const KEEP = `(() => { const V = new __qa.scene.position.constructor(); __qa.scene.updateMatrixWorld(true);
  __qa.scene.traverse((o) => { const g = o.isMesh && o.geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; let top = -1e9;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) top = Math.max(top, V.set(x, y, z).applyMatrix4(o.matrixWorld).y);
    if (top < -1.6) o.userData.noPop = true; }); })()`;
const boot = (code) => "(async () => " + code + ")()";

const shot = koreaFlight({ id: "j6", frames: FRAMES, table, tick: new Function("t", "f", "fps", "k", moonSrc + popSrc),
  prep: async (page) => { await page.evaluate(KEEP); await page.evaluate(boot(POPUP)); await page.evaluate(boot(LETTERS)); } });
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
