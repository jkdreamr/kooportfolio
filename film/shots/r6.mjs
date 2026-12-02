// r6 (112 f): Stargazing hill (Home, outdoors, hour 23): the telescope against the night sky; push in and tilt up toward the moon.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r6",
  frames: 112,
  setup: enter("home", null),
  pageSetup: hideAvatar,
  path: move(112, { pos: [-13.6, 3.5, -30.2], target: [-19, 4.6, -38.2], fov: 35 }, { pos: [-15.4, 3.3, -32.8], target: [-19.2, 5.4, -38.5], fov: 35 }),
};
