// e1tail (paper's plate, local): e1's own line and lens carried on past its last frame for the closing rip: same ray,
// same fixed lens direction, the view width keeps growing from e1's rate at the join and eases to rest (log-rate
// r0 * (1 - f/M)^2). Frame 0 = e1 frame 417 (its last). Passes as in e1: FILM_WORLD, FILM_MATTE.
import { enter, hideAvatarNear, linted, tableFrame } from "./_reveal.mjs";
const WORLD = process.env.FILM_WORLD || "home", MATTE = !!process.env.FILM_MATTE;
const N = 418, K0 = [-10.4255, 1.586, -7.7245], C = [0, -14, -16], W0 = 0.06, W1 = 640, AZ = 0.58, EL = 0.73, M = 110, L = 340; // M: frames to come to rest; L: plate length
const R = [Math.cos(AZ), 0, -Math.sin(AZ)], BK = [-Math.sin(AZ), 0, -Math.cos(AZ)];
const place = (r, b, c) => [C[0] + R[0] * r + BK[0] * b - c[0], 0, C[2] + R[2] * r + BK[2] * b - c[1]];
const OFF = { home: [0, 0, 0], stanford: place(-215, 70, [14, 36]), korea: place(215, 70, [7, 16]) }[WORLD];
const dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];
const r0 = Math.log(W1 / W0) / (N - 1);
const TABLE = linted("e1tail", Array.from({ length: L + 11 }, (_, f) => {
  const u = Math.min(1, f / M), w = W1 * Math.exp((r0 * M * (1 - (1 - u) ** 3)) / 3), tg = C.map((v, i) => v - OFF[i]);
  return { pos: tg.map((v, i) => v + (dir[i] * w) / 1.121), target: tg, fov: 35, roll: 0, hour: 18.9 };
}));
export default {
  id: WORLD === "home" ? "e1tail" : "e1tail_" + WORLD + (MATTE ? "_m" : ""), frames: L,
  setup: enter(WORLD, null, TABLE, 18.9),
  pageSetup: MATTE ? new Function(`return (${hideAvatarNear.toString()})().then(() => __film.hooks.push(() => { const h = __qa.scene.getObjectByName("hub-root"); if (h) h.visible = false; }))`) : hideAvatarNear,
  frame: tableFrame,
};
