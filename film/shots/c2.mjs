// c2 (v2) page plate: the boring page with only "Koo." left on it (the same page edits as o1), held wide
// while the film layer shrinks the world into a rectangle on it and deletes it, then pushed in to the word
// with out-back overshoot (beats 3 to 4) and held. The world tiles, the box and the caret are film-layer
// (film/comp/passes/selectall.js, portalout.js); this plate also backs the second half of c1.
// [Boring Slide: portal-out, questions]
import { lib } from "./_paper.mjs";
export default {
  id: "c2", kind: "paper", frames: 335, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: async () => { __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; },
  frame: (t) => {
    const P = __paper, x = Math.min(1, Math.max(0, (t - 3 * P.BEAT) / P.BEAT)), s = 1.70158, k = x <= 0 ? 0 : 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
    const creep = Math.max(0, t - 4 * P.BEAT) / (8 * P.BEAT);
    P.discs(false);
    P.use({ cx: 640 + (P.kc[0] - 640) * Math.min(1, k), cy: 312 + (P.kc[1] - 312) * Math.min(1, k), w: Math.exp(Math.log(1100) + (Math.log(P.wEnd) - Math.log(1100)) * k) * (1 - 0.05 * creep), roll: 0 });
    return 1;
  },
  meta: () => { const P = __paper, r = P.R.koo; return { koo: P.project([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]) }; },
};
