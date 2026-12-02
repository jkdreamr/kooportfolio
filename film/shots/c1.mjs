// c1: a fast pull back out of the night world through the tear; the torn page closes over
// it. This is the app's physical tear filmed forwards at night and written in reverse
// order (reverse: true), retimed 0.45x pluck / 0.3x tear. In film time the world camera
// carries on the previous shot's straight pull back from the Home island.
import { PAGE } from "./_paper.mjs";
const T = 224 / 60;
const world = (t) => {
  // Film time runs backwards against t. 60 m/s back and up along the r7 line, pitch -3.6 deg.
  const s = 60 * (T - t), pos = [0, 110 + s * 0.23, 440 + s];
  return { pos, target: [0, pos[1] - 6.3, pos[2] - 100], fov: 35 };
};
export default {
  id: "c1", kind: "paper", frames: 224, hour: 23, cam: world(0), view0: PAGE, minView: 300, reverse: true,
  frame: (t) => {
    const p = __qa.peephole, P = __paper, T = 224 / 60;
    if (t >= 0.28 && !P.ripped) { P.ripped = true; p.rip(); }
    // Whole page -> straight dolly into the gap, fastest at the end (= the start of the film shot).
    const u = Math.min(1, Math.max(0, (t - 0.5) / (T + 0.04 - 0.5))), e = u ** 3;
    const roll = 0.16 * P.smooth((t - 0.5) / (T - 0.5));
    P.use({ cx: 640 + 150 * e, cy: 312 - 50 * e, w: 1100 * (1 - e) + 6 * e, roll });
    const s = 60 * (T - t), y = 110 + s * 0.23, z = 440 + s;
    __film.cam = { pos: [0, y, z], target: [0, y - 6.3, z - 100], fov: 35, roll };
    return p.phase === "rest" || p.phase === "peek" ? 0.45 : 0.3;
  },
};
