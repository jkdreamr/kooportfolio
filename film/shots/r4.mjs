// r4 (112 f): Go room (Home): high angle descending on the 9x9 board and its stone bowls.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r4",
  frames: 112,
  setup: enter("home", "go"),
  pageSetup: hideAvatar,
  path: move(112, { pos: [-1.0, 7.5, 2.2], target: [-1.6, 0.5, -3.3], fov: 32 }, { pos: [-1.15, 6.1, 0.9], target: [-1.6, 0.5, -3.3], fov: 32 }),
};
