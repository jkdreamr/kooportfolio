// r2 (112 f): Writing room (Home): head-on push to the typewriter on the writing desk, bookshelves behind.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r2",
  frames: 112,
  setup: enter("home", "writing"),
  pageSetup: hideAvatar,
  path: move(112, { pos: [1.2, 3.4, 5.5], target: [0, 1.3, -4.5], fov: 30 }, { pos: [0.85, 2.9, 2.8], target: [0, 1.35, -4.5], fov: 30 }),
};
