// r2 (112 f): part 2. Writing room (Home): same heading, skimming the writing desk just over the typewriter keys.
import { enter, hideAvatar, fly } from "./_reveal.mjs";
const K = [0, 1.35, -4.3];
const PATH = fly(112, [
  { p: [-11, 2.9, 1.2], look: [-4, 0, -4], roll: 0 },
  { p: [-6, 2.7, -0.6], look: [0, 0, -4.3], roll: 3 },
  { p: [-2.2, 2.45, -2.1], look: [0, 0, -4.3], roll: 2 },
  { p: [1.2, 2.45, -2.3], look: [2.6, 0, -5], roll: -2 },
  { p: [5, 2.6, -2.2], look: [7, 0, -7], roll: -3 },
  { p: [8.5, 2.6, -2.6], look: [9.5, 0, -9], roll: -2, pitch: 30 },
], { fov: 32, pitch: 26 });
export default {
  id: "r2",
  frames: 112,
  setup: enter("home", "writing", PATH.keys[0]),
  pageSetup: hideAvatar,
  frame: function () { __noVoid(); },
  path: PATH,
};
