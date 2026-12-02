// r1 (112 f): one flight through the rooms, part 1. Cognition office (Korea): in from the left at desk height, close
// past the Devin desks and monitors under the Cognition sign, out to the right still moving.
import { enter, hideAvatar, fly } from "./_reveal.mjs";
const S = [-2.1, 2.6, 9.8];
const PATH = fly(112, [
  { p: [-16, 2.6, 15.5], look: [-6, 2.2, 10.5], roll: 0 },
  { p: [-10, 2.1, 13.4], look: [-2.1, 2.6, 9.8], roll: 4 },
  { p: [-4.5, 1.9, 12.2], look: [-1, 2.4, 9.8], roll: 2 },
  { p: [0.5, 1.9, 12.0], look: [3.5, 1.6, 8.5], roll: -3 },
  { p: [4.5, 2.2, 12.3], look: [8, 0.8, 7], roll: -5 },
  { p: [8.5, 2.6, 12.0], look: [11, 0.6, 4], roll: -3 },
]);
export default {
  id: "r1",
  frames: 112,
  setup: enter("korea", "cognition", PATH.keys[0]),
  pageSetup: hideAvatar,
  path: PATH,
};
