// r5 (111 f): Kitchen (Home): push over the counter to the prep table with board and knife block.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r5",
  frames: 111,
  setup: enter("home", "kitchen"),
  pageSetup: hideAvatar,
  path: move(111, { pos: [5.3, 4.1, 4.3], target: [-1.6, 0.7, -4.5], fov: 35 }, { pos: [3.7, 3.0, 1.9], target: [-1.6, 1.05, -4.5], fov: 35 }),
};
