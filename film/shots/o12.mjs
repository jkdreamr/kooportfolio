// o1 + o2 (v4, device 5: "five worlds through the first rip") as one take, delivered split at the timeline cut
// (frame 223). The site's page, locked: "Koo" at about 40% of frame width, no push, no scale, no camera move at all.
// The app's own physical tear (peek -> tearing) starts on frame 0 and is stepped slowly (the returned time scale), then
// breaks wide into the bar 3 downbeat (frame 335) so the paper leaves the frame.
// The world is not drawn here: the take is keyed (paper.key) and film/comp/passes/behind.js lays the plates behind it.
// "Joshua" and the nav are hidden on the page before the take (elements hidden, sheet re-rasterised).
import { lib } from "./_paper.mjs";
export default {
  id: "o12", kind: "paper", frames: 446, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  pageSetup: async () => { __paper.erase("first"); await __paper.wait; __paper.erase("nav"); await __paper.wait; __paper.wait = null; },
  frame: (t, f, fps) => {
    const p = __qa.peephole, P = __paper, B = P.BEAT;
    P.discs(false);
    P.key = [0, 1, 0]; P.lock = true;
    P.use({ cx: P.kc[0], cy: P.kc[1], w: P.wEnd, roll: 0 });
    if (!P.ripped) { P.ripped = true; const oc = p.onCommit.bind(p); p.onCommit = () => { oc(); p.timeScale = 0.12; }; p.rip(); }
    if (p.phase === "rest" || p.phase === "peek") return 1;
    if (P.g0 == null) { P.g0 = t; p.timeScale = 1; }
    const K = [[P.g0, 0.004], [1.5 * B, 0.28], [3 * B, 0.38], [11.5 * B, 0.46], [12.7 * B, 1.0], [16 * B, 1.3]];
    const at = (g) => { for (let i = 1; i < K.length; i++) if (g <= K[i][0] || i === K.length - 1) return K[i - 1][1] + ((K[i][1] - K[i - 1][1]) * (g - K[i - 1][0])) / (K[i][0] - K[i - 1][0]); };
    return (at(t + 1 / fps) - at(t)) * fps;
  },
  meta: () => ({ phase: __qa.peephole.phase, tearT: __paper.state().tearT }),
};
