// r3 (111 f): Beat Lab (Home): low slide down the row of four pads on the stage, speakers and keyboard behind.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r3",
  frames: 111,
  setup: enter("home", "music"),
  pageSetup: hideAvatar,
  path: move(111, { pos: [8, 2.6, -0.2], target: [0, 0.7, -2], fov: 30 }, { pos: [6.5, 2.25, -0.75], target: [0, 0.7, -2], fov: 30 }),
};
