// c1: night sky through the tear; the torn page closes over the world. This is the app's
// physical tear filmed forwards at night and written in reverse order (reverse: true),
// retimed 0.45x pluck / 0.33x tear. Forward: whole page -> push into the gap.
import { PAGE, SKY } from "./_paper.mjs";
export default {
  id: "c1", kind: "paper", frames: 224, hour: 22, cam: SKY, view0: PAGE, minView: 420, reverse: true,
  frame: (t) => {
    const p = __qa.peephole, P = __paper;
    if (t >= 0.28 && !P.ripped) { P.ripped = true; p.rip(); }
    const A = { cx: 640, cy: 312, w: 1100 }, D = { cx: 790, cy: 262, w: 420 };
    P.use(P.mix(A, D, P.smooth((t - 1.2) / 2.67)));
    const az = ((315 - 1.6 * t) * Math.PI) / 180, c = __film.cam;
    c.target = [c.pos[0] + Math.sin(az) * 100, 14, c.pos[2] + Math.cos(az) * 100];
    return p.phase === "rest" || p.phase === "peek" ? 0.45 : 0.33;
  },
};
