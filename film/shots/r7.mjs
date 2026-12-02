// r7 (223 f): Home at hour 23. Straight pull back from over the village until the island is small; ends mostly night sky.
import { enter, hideAvatar } from "./_reveal.mjs";
export default {
  id: "r7",
  frames: 223,
  setup: enter("home", null),
  pageSetup: hideAvatar,
  // Geometric dolly along one line (constant rate of apparent shrink), eased at both ends; the view tilts up 4 degrees.
  frame: function (t) {
    const T = (223 + 8) / 60, x = Math.min(1, t / T), u = 0.35 * x + 0.65 * (x * x * x * (x * (x * 6 - 15) + 10));
    const k = 13, g = (Math.pow(k, u) - 1) / (k - 1);
    const pos = [0, 14 + 96 * g, 40 + 400 * g], pitch = (-7.6 + 4.0 * u) * Math.PI / 180;
    __film.cam = { pos, target: [0, pos[1] + Math.sin(pitch) * 100, pos[2] - Math.cos(pitch) * 100], fov: 35 };
  },
};
