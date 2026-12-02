// r2 (112 f): part 2. Writing room (Home): same heading, skimming the writing desk just over the typewriter keys.
import { enter, hideAvatar, fly } from "./_reveal.mjs";
const K = [0, 1.35, -4.3];
const PATH = fly(112, [
  { p: [-15, 3.2, 1.5], look: [-6, 2.0, -3], roll: 0 },
  { p: [-9, 3.0, -0.6], look: [0, 1.9, -4.3], roll: 4 },
  { p: [-4, 2.9, -2.2], look: [0, 1.9, -4.3], roll: 2 },
  { p: [0.5, 2.9, -2.6], look: [2.5, 1.4, -5.5], roll: -3 },
  { p: [4.5, 3.0, -2.4], look: [7.5, 0.8, -7], roll: -5 },
  { p: [8.5, 3.2, -2.8], look: [11, 0.6, -9.5], roll: -3 },
]);
export default {
  id: "r2",
  frames: 112,
  setup: enter("home", "writing", PATH.keys[0]),
  pageSetup: hideAvatar,
  path: PATH,
};
