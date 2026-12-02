// o2: the o is plucked, the page tears diagonally through the word, sky in the gap,
// the camera goes through the tear. The app's own physical tear (peek -> tearing), retimed
// by stepping the virtual clock slower (0.5x pluck, 0.24x tear) so it fills the bar.
import { KOO, SKY } from "./_paper.mjs";
export default {
  id: "o2", kind: "paper", frames: 223, hour: 5.8, cam: SKY, view0: KOO, minView: 60,
  frame: (t) => {
    const p = __qa.peephole, P = __paper;
    if (t > 1e-6 && !P.ripped) { P.ripped = true; p.rip(); }
    const A = { cx: 764.5, cy: 241.5, w: 168 }, B = { cx: 795, cy: 250, w: 250 }, C = { cx: 790, cy: 262, w: 60 };
    P.use(t < 0.95 ? P.mix(A, B, P.smooth(t / 0.95)) : P.mix(B, C, Math.min(1, Math.max(0, (t - 0.95) / 2.77)) ** 2.2));
    // The cloud ring drifts across the gap: a slow pan of the world camera.
    const az = ((315 - 1.6 * t) * Math.PI) / 180, c = __film.cam;
    c.target = [c.pos[0] + Math.sin(az) * 100, 14, c.pos[2] + Math.cos(az) * 100];
    return p.phase === "rest" || p.phase === "peek" ? 0.5 : 0.24;
  },
};
