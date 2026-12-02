// r5 (335 f): thirty steps back from the doorknob [Boring Slide: dominoes / S7]. View width = 0.02 m x 1.5^n; each of
// the 30 steps is a 3-frame snap, on a rhythm that accelerates slightly (interval shrinks 2.5 % a step). From the
// kitchen doorknob: door, house front, street, village, the whole Home island at night.
import { enter, hideAvatarNear } from "./_reveal.mjs";
export default {
  id: "r5",
  frames: 335,
  setup: enter("home", null),
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const F = t * 60, N = 30, q = 0.975, first = 8, span = 335 - first - 12; // hold 8 f on the knob, 12 f at the end
    const g0 = (span * (1 - q)) / (1 - Math.pow(q, N));
    let n = 0, at = first;
    for (let i = 0; i < N; i++) {
      const x = Math.max(0, Math.min(1, (F - at) / 3));
      n += x * x * (3 - 2 * x);
      at += g0 * Math.pow(q, i);
    }
    const K = [-10.415, 1.705, -7.625], C = [0, 0, -16], w = 0.02 * Math.pow(1.5, n), d = w / 1.121; // 1.121 = 2 tan(hfov/2) at 35 deg vertical, 16:9
    const s = Math.max(0, Math.min(1, (n - 8) / 14)), pitch = ((2 + 40 * s) * Math.PI) / 180;
    const tg = K.map((v, i) => v + (C[i] - v) * s);
    __film.cam = { pos: [tg[0], tg[1] + Math.sin(pitch) * d, tg[2] + Math.cos(pitch) * d], target: tg, fov: 35 };
  },
};
