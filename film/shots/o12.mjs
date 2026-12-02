// o1 + o2 (v8, device 5: "five worlds through the first rip") as one take, delivered split at the timeline cut
// (frame 223). The site's page, locked: "Koo" at about 40% of frame width, no push, no scale, no camera move at all.
// The app's own physical tear starts on frame 0 (the pinch at double speed, clean page for under half a beat) and its
// clock is then set outright so it never stops widening: the seam is level (aim 0), through the counters of the word.
// The pinch does not drag the letter or the sheet (paper.still), so the word stays as printed and splits between the two
// sheets; a long lens (paper.fov) keeps lifting paper from growing in frame. The upper sheet leaves on beat 8 (frame 223).
// The world is not drawn here: the take is keyed (paper.key) and film/comp/passes/behind.js lays the plates behind it
// (Stanford, train, jet, Korea, Home; cuts at beats 4, 6, 7, 7.5; the Home plate runs on to the end of the take).
// "Joshua" and the nav are hidden on the page before the take (elements hidden, sheet re-rasterised).
import { lib } from "./_paper.mjs";
export default {
  id: "o12", kind: "paper", frames: 446, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: async () => { __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; },
  frame: (t, f, fps) => {
    const p = __qa.peephole, P = __paper, B = P.BEAT;
    P.discs(false);
    P.key = [0, 1, 0]; P.lock = true; P.fov = 5; P.still = true;
    P.use({ cx: P.kc[0], cy: P.kc[1], w: P.wEnd, roll: 0 });
    if (!P.ripped) { P.ripped = true; const oc = p.onCommit.bind(p); p.onCommit = () => { oc(); p.timeScale = 0.12; }; p.rip(); p.aim = 0; }
    if (p.phase === "rest" || p.phase === "peek") return 2; // the pluck at double speed: the paper parts inside the first beat
    if (P.g0 == null) P.g0 = t;
    // the tear's own clock is set outright (its tick clamps large steps): slit by beat 1, the lower sheet peeled by beat 4, the upper gone on beat 8
    const K = [[P.g0, 0.2], [1 * B, 0.38], [4 * B, 0.5], [8.3 * B, 0.64], [16 * B, 1.3]];
    const at = (g) => { for (let i = 1; i < K.length; i++) if (g <= K[i][0] || i === K.length - 1) return K[i - 1][1] + ((K[i][1] - K[i - 1][1]) * (g - K[i - 1][0])) / (K[i][0] - K[i - 1][0]); };
    p.timeScale = 0; p.tearT = at(t);
    return 1;
  },
  meta: () => ({ phase: __qa.peephole.phase, tearT: __paper.state().tearT }),
};
