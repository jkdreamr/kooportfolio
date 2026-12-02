// o2 (v2): on the cut the page swings back hard and is a sheet of paper standing in the sky,
// the camera already coming at the word; the paper breaks on the next downbeat (frame 112),
// outward from the word; the camera goes through the tear, its torn lip wiping the lens, into
// cloud. [Boring Slide: tower portal-in; Mario Odyssey 0:18, Zelda 0:04-0:11].
// The app's own physical tear (peek -> tearing), stepped at SLOW once the paper parts.
// The cloud is one of the sky's own cloud billboards.
import { lib } from "./_paper.mjs";
const HOUR = 5.8, PRESS = 1.8667 - 0.4, SLOW = 0.3;
export default {
  id: "o2", kind: "paper", frames: 223, hour: HOUR, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: eval(`async () => { __paper.o2 = { press: ${PRESS}, slow: ${SLOW} }; __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; }`),
  frame: (t) => {
    const p = __qa.peephole, P = __paper;
    P.discs(false);
    if (t >= P.o2.press - 1e-6 && !P.ripped) { P.ripped = true; p.rip(); }
    P.wc = P.flight(t);
    return p.phase === "rest" || p.phase === "peek" ? 1 : P.o2.slow;
  },
  meta: () => ({ cam: { pos: __paper.wc.pos, dir: __paper.wc.dir }, koo: __paper.project([[__paper.R.koo[0], __paper.R.koo[1]], [__paper.R.koo[2], __paper.R.koo[1]], [__paper.R.koo[2], __paper.R.koo[3]], [__paper.R.koo[0], __paper.R.koo[3]]]), phase: __qa.peephole.phase }),
};
