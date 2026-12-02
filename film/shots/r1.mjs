// r1 (112 f): one flight through the rooms, part 1. Cognition office (Korea): in from the left at desk height, close
// past the Devin desks and monitors under the Cognition sign; it ends still moving, on the second Devin monitor.
import { enter, hideAvatar, fly } from "./_reveal.mjs";
const S = [-2.1, 2.6, 9.8];
const PATH = fly(112, [
  { p: [-13, 3.4, 16.5], look: [-5, 0, 10], roll: 0 },
  { p: [-8.5, 3.7, 15.4], look: [-3.5, 0, 9.8], roll: 3 },
  { p: [-5, 3.8, 14.8], look: [-2.1, 0, 9.6], roll: 2 },
  { p: [-2, 3.7, 14.2], look: [-1, 0, 9.6], roll: -2 },
  { p: [0.8, 3.4, 13.4], look: [1.2, 0, 9.6], roll: -3 },
], { fov: 30, pitch: 24 });
export default {
  id: "r1",
  frames: 112,
  setup: enter("korea", "cognition", PATH.keys[0]),
  pageSetup: hideAvatar,
  frame: function () { __noVoid(); },
  path: PATH,
};
