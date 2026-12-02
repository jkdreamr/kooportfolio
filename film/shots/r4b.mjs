// r4, last 40 of 112 f (+8 handles): out of the white stone bowl onto the island in low morning sun, a run down the
// Home street that swings round into the kitchen's front door and lands in a macro on the rim of its brass doorknob
// (the only round doorknob on Home). The view narrows geometrically to r5's step 0 (0.08 m), so r5 starts from the same frame.
import { enter, hideAvatarNear } from "./_reveal.mjs";
export default {
  id: "r4b",
  frames: 40,
  setup: enter("home", null, null, 7),
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const k = __knob, u = Math.min(1, t / (40 / 60)), w = 0.08 * Math.pow(18 / 0.08, 1 - u);
    // heading swings from along the street to r5's first view of the door while the camera is still far out
    const s = Math.min(1, u / 0.6), e = s * s * (3 - 2 * s);
    __film.hour(7);
    __film.cam = { ...__knobCam(w, -1.25 + (k.az + 1.25) * e, 0.03 + (k.el - 0.03) * e, __step(Math.log(4) / Math.log(1.5)).target), roll: -0.09 * Math.sin(Math.PI * s) };
  },
};
