// c1 (v3): the reverse of the opening. The world of r5's last frames (Home small in a dusk sky) fills the frame, the
// torn lip wipes back in, and the torn page closes over it until the site's whole page is shut and at rest.
// It is the app's own physical tear filmed forwards (the opening's move from the whole page, its four bars in two) and
// written backwards (reverse: true). The page is the site's page untouched.
import { lib, R5 } from "./_paper.mjs";
const T = 223 / 60, G = 6.0 / T;
export default {
  id: "c1", kind: "paper", frames: 223, hour: R5.hour, lib, cam: R5.cam(R5.n), view0: { cx: 640, cy: 312, w: 1100 }, minView: 300, reverse: true,
  pageSetup: eval(`() => { __paper.c1 = { T: ${T}, G: ${G}, n: ${R5.n}, cam: ${R5.cam.toString()} }; }`),
  frame: (t, f, fps) => {
    const p = __qa.peephole, P = __paper, C = P.c1, g = Math.max(0, t) * C.G;
    P.discs(false);
    if (t >= 0 && !P.ripped) { P.ripped = true; const oc = p.onCommit.bind(p); p.onCommit = () => { oc(); p.timeScale = 0.12; }; p.rip(); }
    P.rip(g, { wide: true });
    __film.cam = C.cam(C.n + 0.2 * (C.T - t)); // film time runs backwards against t: the island keeps falling away
    if (p.phase === "rest" || p.phase === "peek") return 1;
    if (P.g0 == null) { P.g0 = g; p.timeScale = 1; }
    return (P.tearAt(g + C.G / fps, P.g0) - P.tearAt(g, P.g0)) * fps;
  },
  meta: () => ({ phase: __qa.peephole.phase }),
};
