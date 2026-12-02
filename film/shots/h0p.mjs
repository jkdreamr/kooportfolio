// h0p (paper placeholder, local): one straight descent on e1's ray and lens, three islands (e1's placement) to Home filling the frame, constant log-rate, dawn. Stand-in until home sends its h0.
import { enter, hideAvatarNear, linted, tableFrame } from "./_reveal.mjs";
const WORLD = process.env.FILM_WORLD || "home", MATTE = !!process.env.FILM_MATTE;
const N = 418, K0 = [-10.4255, 1.586, -7.7245], C = [0, -14, -16], W0 = 0.06, W1 = 640, AZ = 0.58, EL = 0.73, L = 446, WA = 700, WB = 115;
const R = [Math.cos(AZ), 0, -Math.sin(AZ)], BK = [-Math.sin(AZ), 0, -Math.cos(AZ)];
const place = (r, b, c) => [C[0] + R[0] * r + BK[0] * b - c[0], 0, C[2] + R[2] * r + BK[2] * b - c[1]];
const OFF = { home: [0, 0, 0], stanford: place(-215, 70, [14, 36]), korea: place(215, 70, [7, 16]) }[WORLD];
const dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];
const TABLE = linted("h0p", Array.from({ length: L + 11 }, (_, f) => {
  const w = WA * Math.pow(WB / WA, f / (L - 1)), tg = C.map((v, i) => v - OFF[i]);
  return { pos: tg.map((v, i) => v + (dir[i] * w) / 1.121), target: tg, fov: 35, roll: 0, hour: 5.6 };
}));
export default {
  id: WORLD === "home" ? "h0p" : "h0p_" + WORLD + (MATTE ? "_m" : ""), frames: L,
  setup: enter(WORLD, null, TABLE, 5.6),
  pageSetup: MATTE ? new Function(`return (${hideAvatarNear.toString()})().then(() => __film.hooks.push(() => { const h = __qa.scene.getObjectByName("hub-root"); if (h) h.visible = false; }))`) : hideAvatarNear,
  frame: tableFrame,
};
