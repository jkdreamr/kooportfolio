// o2: the o is plucked, the page tears diagonally through the word, and the camera flies
// through the tear at speed. The app's own physical tear (peek -> tearing), retimed by
// stepping the virtual clock slower (0.5x pluck, 0.2x tear). Behind the page the world
// camera is already flying at the Home island at dawn (the next shot dives at it).
import { KOO, GAP } from "./_paper.mjs";
const world = (t) => {
  // 55 m/s along the line from the south-west toward the island's south rim.
  const d = [0.652, -0.255, -0.714], s = 55 * (3.86 - t), pos = [-109 - d[0] * s, 34 - d[1] * s, 105 - d[2] * s];
  return { pos, target: [-4, -7, -10], fov: 30 };
};
export default {
  id: "o2", kind: "paper", frames: 223, hour: 5.8, cam: world(0), view0: KOO, minView: 60,
  frame: (t) => {
    const p = __qa.peephole, P = __paper;
    if (t > 1e-6 && !P.ripped) { P.ripped = true; p.rip(); }
    // Ease back off the word as the o comes away, then dive: a straight dolly at the gap
    // that keeps accelerating and is through the page plane just after the out point.
    const u = Math.min(1, Math.max(0, (t - 0.95) / 2.9)), e = u ** 4, a = P.smooth(t / 0.95);
    const cx = 764.5 + (795 - 764.5) * a + (790 - 795) * e, cy = 241.5 + (250 - 241.5) * a + (262 - 250) * e;
    const roll = -0.16 * P.smooth((t - 0.95) / 2.9);
    P.use({ cx, cy, w: (168 + (250 - 168) * a) * (1 - e) + 6 * e, roll });
    const s = 55 * (3.86 - t), d = [0.652, -0.255, -0.714];
    __film.cam = { pos: [-109 - d[0] * s, 34 - d[1] * s, 105 - d[2] * s], target: [-4, -7, -10], fov: 30, roll };
    return p.phase === "rest" || p.phase === "peek" ? 0.5 : 0.2;
  },
};
