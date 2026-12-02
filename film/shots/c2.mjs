// c2 (v4): the same locked page, held to the end of the film (no push, no caret). The picture stays in the "o" (land, n = 0).
// The page is the site's page framed as the film's first frame: "Koo" at about 40% of frame width, "Joshua" and the nav
// hidden on the page before the take (elements hidden, sheet re-rasterised). Nothing moves.
import { lib } from "./_paper.mjs";
export default {
  id: "c2", kind: "paper", frames: 335, hour: 18.9, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: async () => { __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; },
  frame: () => { const P = __paper; P.discs(false); P.key = [0, 1, 0]; P.lock = true; P.use({ cx: P.kc[0], cy: P.kc[1], w: P.wEnd, roll: 0 }); return 1; },
};
