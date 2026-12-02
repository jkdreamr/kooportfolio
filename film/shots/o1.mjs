// o1: poster. Macro on the word Koo; the loose first o stirs (the app's own hover stir).
import { KOO } from "./_paper.mjs";
export default {
  id: "o1", kind: "paper", frames: 223, hour: 5.8, cam: { pos: [-247, 88, 256], target: [-4, -7, -10], fov: 30 }, view0: KOO, minView: KOO.w,
  frame: (t) => {
    const sim = __qa.peephole.sim, P = __paper;
    P.use({ cx: 764.5, cy: 241.5, w: 168 });
    // Three stirs, one per beat (0.93 s apart), each a strength the site itself uses.
    P.k ??= 0;
    const at = [0.93, 1.86, 2.79], kick = [[-18, -12], [30, -40], [-30, -40]]; // on the beat; the site's own "tell" strengths
    if (P.k < at.length && t >= at[P.k] - 1e-6) { sim.impulse(kick[P.k][0], kick[P.k][1]); P.k++; }
    return 1;
  },
};
