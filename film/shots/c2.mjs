// c2 (66 f; 56 in the cut + 10 under the paper fold): #12, out of the screen. Cognition office (Korea): the lens backs
// away on one straight line, level, lens fixed square to the wall, from the right-hand Devin monitor (screen 2.39 x 0.99 m at z 10.88), starting where the screen
// fills the frame top to bottom. The assembly lays the Writing room shot on that screen (see _v5.py).
import { enter, hideAvatar, linted, tableFrame } from "./_reveal.mjs";
export const SCREEN = { c: [-0.05, 2.38, 10.88], w: 2.39, h: 0.99 };
const N = 66, D0 = SCREEN.h / 2 / Math.tan((50 * Math.PI) / 360), SIDE = -0.42; // the line leans left so the second monitor comes in
export const TABLE = linted("c2", Array.from({ length: N + 11 }, (_, f) => {
  const d = D0 * Math.pow(4.71, f / 55), p = [SCREEN.c[0] + SIDE * (d - D0), SCREEN.c[1], SCREEN.c[2] + d];
  return { pos: p, target: [p[0], p[1], p[2] - 8], fov: 50, roll: 0 };
}));
export default { id: "c2", frames: N, setup: enter("korea", "cognition", TABLE), pageSetup: hideAvatar, frame: tableFrame };
