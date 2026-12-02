// c2: the page (footer out of frame) for one beat, then a push in to the word Koo. Hold.
import { PAGE, KOO } from "./_paper.mjs";
export default {
  id: "c2", kind: "paper", frames: 223, hour: 23, cam: { pos: [0, 163, 672], target: [0, 157, 572], fov: 35 }, view0: PAGE, minView: KOO.w,
  frame: (t) => {
    const P = __paper;
    P.use(P.mix({ cx: 640, cy: 312, w: 1100 }, { cx: 764.5, cy: 241.5, w: 168 }, P.smooth((t - 0.93) / 1.86)));
    return 1;
  },
};
