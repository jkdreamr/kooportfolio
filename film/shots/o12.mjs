// o1 + o2 (v3) as one continuous take, delivered split at the timeline cut (frame 223): the site's page, macro on
// "Koo", and the app's own physical tear (peek -> tearing) as the whole four bars. The press is on frame 0; the tear is
// stepped slowly (the returned time scale) so it opens through o1, breaks wide on the bar 2 downbeat and the camera
// goes through it on the bar 3 downbeat into the dawn sky. [Mario Odyssey 0:18, Zelda 0:04-0:11]
// "Joshua" and the nav are hidden on the page before the take (elements hidden, sheet re-rasterised).
import { lib } from "./_paper.mjs";
export default {
  id: "o12", kind: "paper", frames: 446, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: async () => { __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; },
  frame: (t, f, fps) => {
    const p = __qa.peephole, P = __paper;
    P.discs(false);
    if (!P.ripped) { P.ripped = true; const oc = p.onCommit.bind(p); p.onCommit = () => { oc(); p.timeScale = 0.12; }; p.rip(); } // the app's first tick of the tear is a whole frame: make it a small one
    P.wc = P.rip(t);
    if (p.phase === "rest" || p.phase === "peek") return 1;
    if (P.g0 == null) { P.g0 = t; p.timeScale = 1; }
    return (P.tearAt(t + 1 / fps, P.g0) - P.tearAt(t, P.g0)) * fps;
  },
  meta: () => ({ cam: { pos: __paper.wc.pos, dir: __paper.wc.dir }, phase: __qa.peephole.phase, tearT: __paper.state().tearT }),
};
