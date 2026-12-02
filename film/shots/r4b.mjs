// r4, last 40 of 112 f (+8 handles): out on the island at night, a run down the Home street that hooks left into the
// kitchen's front door and lands in a macro on its brass doorknob (the only round doorknob on Home). The distance to
// the knob shrinks geometrically, so the move is r5 run backwards and r5 can start from the same frame.
import { enter, hideAvatarNear } from "./_reveal.mjs";
export default {
  id: "r4b",
  frames: 40,
  setup: enter("home", null),
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const K = [-10.415, 1.705, -7.625], u = Math.min(1, t / (40 / 60)), d = 0.018 * Math.pow(16 / 0.018, 1 - u);
    // heading swings from along the street (+x) to straight at the door (-z) while the camera is still far out
    const a = (1 - Math.min(1, u / 0.55)) ** 2 * 1.25, dir = [-Math.sin(a), 0.03 * (1 - u), Math.cos(a)];
    __film.cam = { pos: [K[0] + dir[0] * d, K[1] + dir[1] * d, K[2] + dir[2] * d], target: K, fov: 35, roll: -0.09 * Math.sin(Math.PI * Math.min(1, u / 0.6)) };
  },
};
