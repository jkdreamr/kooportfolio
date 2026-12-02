// c2 (v3): the closed page, the site's own, untouched; a push in to the word "Koo" until it fills the frame. Hold.
import { lib, R5 } from "./_paper.mjs";
export default {
  id: "c2", kind: "paper", frames: 335, hour: R5.hour, lib, cam: R5.cam(R5.n), view0: { cx: 640, cy: 312, w: 1100 }, minView: 150,
  frame: (t) => {
    const P = __paper, k = P.smooth((t - 0.2) / 2.9), w1 = (P.R.koo[2] - P.R.koo[0]) * 1.16;
    P.discs(false);
    P.use({ cx: 640 + (P.kc[0] - 640) * k, cy: 312 + (P.kc[1] - 312) * k, w: Math.exp(Math.log(1100) + (Math.log(w1) - Math.log(1100)) * k), roll: 0 });
    return 1;
  },
};
