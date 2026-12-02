// e1x (paper's plate, local): e1 carried on past its last preview frame (table frame 444) for the reversed rip: same
// ray and lens, islands already paper and folded flat (popup radius 0, ink 0); the view-width log rate carries on from
// e1's end rate and eases down to a tenth of it. Frame 0 = e1 table frame 444. Passes: FILM_WORLD=home|stanford|korea,
// laid together with a darken (min) since everything but the island outlines is paper.
import { enter, hideAvatarNear, linted } from "./_reveal.mjs";
import { POPUP } from "../harness/popup.mjs";
const WORLD = process.env.FILM_WORLD || "home", EASE = +(process.env.EASE || 0.9);
const N = 446, F0 = 444, K0 = [-10.4255, 1.586, -7.7245], C = [0, -14, -16], W0 = 0.06, W1 = 560, AZ = 0.58, EL = 0.73, L = 440, F_FOLD = 388;
const R = [Math.cos(AZ), 0, -Math.sin(AZ)], BK = [-Math.sin(AZ), 0, -Math.cos(AZ)];
const place = (r, b, c) => [C[0] + R[0] * r + BK[0] * b - c[0], 0, C[2] + R[2] * r + BK[2] * b - c[1]];
const OFF = { home: [0, 0, 0], stanford: place(-118, 50, [14, 36]), korea: place(118, 50, [7, 16]) }[WORLD];
const PC = { home: [-6, -18], stanford: [14, 36], korea: [7, 16] }[WORLD], ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
const dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];
const lw = (f) => { const u = f / (N - 1); return 0.4 * u + 0.6 * (1 - (1 - u) * (1 - u)); }, k = Math.log(W1 / W0);
let lg = lw(F0) * k; const r1 = (lw(F0) - lw(F0 - 1)) * k;
const TABLE = linted("e1x", Array.from({ length: L + 11 }, (_, g) => {
  if (g > 0) lg += r1 * (1 - EASE * ss(g / 90));
  const f = F0 + g, w = W0 * Math.exp(lg), tg = mix(K0, C, Math.min(1, w / W1)).map((v, i) => v - OFF[i]);
  return { pos: tg.map((v, i) => v + (dir[i] * w) / 1.121), target: tg, fov: 35, roll: 0, pc: PC, rad: 400 * (1 - ss((f - F_FOLD) / (N + 6 - F_FOLD))) };
}));
const go = enter(WORLD, null, TABLE, 18.9);
export default {
  id: "e1x_" + WORLD, frames: L,
  setup: async (page) => { await go(page); await page.evaluate(`(async () => { ${POPUP} })()`); },
  pageSetup: new Function(`return (${hideAvatarNear.toString()})().then(() => __film.hooks.push(() => { const fg = __qa.scene.fog; if (fg) { fg.near = 1e6; fg.far = 2e6; } }))`),
  frame: function (t) { const c = window.__table[Math.round(t * 60)]; window.__popup.set({ centre: c.pc, radius: c.rad, soft: 40, ink: 0 }); __film.hour(18.9); __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 }; },
};
