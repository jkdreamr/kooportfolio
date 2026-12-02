// r1 (112 f): one flight through the rooms, part 1. Cognition office (Korea): in from the left at desk height, close
// past the Devin desks and monitors under the Cognition sign, out to the right still moving.
import { enter, hideAvatar, fly } from "./_reveal.mjs";
const S = [-2.1, 2.6, 9.8];
const PATH = fly(112, [
  { p: [-13, 3.4, 16.5], look: [-5, 0, 10], roll: 0 },
  { p: [-7, 3.8, 15], look: [-2.1, 0, 9.6], roll: 3 },
  { p: [-2, 3.8, 14.4], look: [-1, 0, 9.6], roll: 2 },
  { p: [2.5, 3.4, 13.6], look: [4, 0, 9], roll: -2 },
  { p: [6, 2.9, 12.8], look: [8, 0, 7], roll: -3 },
  { p: [9, 2.6, 12], look: [10, 0, 5], roll: -2, pitch: 30 },
], { fov: 30, pitch: 24 });
export default {
  id: "r1",
  frames: 112,
  setup: enter("korea", "cognition", PATH.keys[0]),
  pageSetup: hideAvatar,
  frame: function () { __noVoid(); },
  path: PATH,
};
