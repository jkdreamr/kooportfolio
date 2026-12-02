// r1 (112 f): Cognition office (Korea): push in on the Cognition wall sign over the two Devin desks.
import { enter, hideAvatar, move } from "./_reveal.mjs";
export default {
  id: "r1",
  frames: 112,
  setup: enter("korea", "cognition"),
  pageSetup: hideAvatar,
  path: move(112, { pos: [3.9, 5.9, 20.6], target: [-2.1, 2.1, 9.6], fov: 30 }, { pos: [1.9, 5.1, 17.4], target: [-2.1, 2.5, 9.6], fov: 30 }),
};
