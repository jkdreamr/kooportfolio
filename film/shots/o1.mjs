// o1: poster. Macro on the word Koo; the loose first o stirs (the app's own hover stir).
import { KOO, SKY } from "./_paper.mjs";
export default {
  id: "o1", kind: "paper", frames: 223, hour: 5.8, cam: SKY, view0: KOO, minView: KOO.w,
  frame: (t) => {
    const sim = __qa.peephole.sim, P = __paper;
    P.use({ cx: 764.5, cy: 241.5, w: 168 });
    // Stirs at 0.93 s and 1.86 s (beats 2 and 3 of the bar); settled again before the cut.
    P.k ??= 0;
    const at = [0.93, 1.86], kick = [[-14, -26], [20, -40]];
    if (P.k < at.length && t >= at[P.k] - 1e-6) { sim.impulse(kick[P.k][0], kick[P.k][1]); P.k++; }
    return 1;
  },
};
