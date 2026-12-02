// o2 (v2): the rip on the downbeat, outward from the word; the camera, already diving at
// the sheet, goes through the tear into cloud; ends on the cloud's near-white.
// [Mario Odyssey 0:18, Zelda 0:04-0:11]. The app's own physical tear (peek -> tearing),
// stepped at 0.35x once the paper parts. The cloud is the sky's own cloud billboard.
import { lib } from "./_paper.mjs";
export default {
  id: "o2", kind: "paper", frames: 223, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 400,
  frame: (t) => {
    const p = __qa.peephole, P = __paper;
    P.discs(false);
    if (t > 1e-6 && !P.ripped) { P.ripped = true; p.rip(); }
    const c = P.flight(223 / 60 + t);
    P.ci ??= P.cloud(c.pos, c.dir).i;
    const cl = P.cloud(c.pos, c.dir, P.ci).pos;
    // Turn onto the cloud and rush it (the sky's billboards ride with the camera, so the rush is the lens).
    const k = P.smooth(t / 1.6), e = P.smooth((t - 0.5) / 3.2);
    __film.cam = { pos: c.pos, target: [0, 1, 2].map((i) => c.target[i] + (cl[i] - c.target[i]) * k), fov: 35 * Math.pow(0.7 / 35, e) };
    // The press's 0.24 s wind-up is stepped through in two frames so the rip lands on the downbeat.
    return p.phase === "rest" || p.phase === "peek" ? 4 : 0.35;
  },
};
