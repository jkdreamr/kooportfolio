// x4 (55 f): THE RUN, left to right down the Korea night street, hooking into the Cognition office's front door until
// the door fills the lens (the wipe into r1). The paper tear at the start is a compositing pass, not rendered here.
import { enter, hideAvatarNear, fly } from "./_reveal.mjs";
const D = [4.5, 1.5, -16.85];
const PATH = fly(55, [
  { p: [-20, 2.0, -12.6], roll: 0 },
  { p: [-10, 1.8, -12.8], roll: 0 },
  { p: [-2, 1.7, -12.6], look: D, roll: 6 },
  { p: [2.6, 1.6, -13.4], look: D, roll: 5 },
  { p: [4.4, 1.55, -15.2], look: D, roll: 0 },
  { p: [4.5, 1.5, -16.2], look: D, roll: 0 },
], { fov: 50, tail: { p: [4.5, 1.5, -16.4], look: D } });
export default {
  id: "x4",
  frames: 55,
  setup: enter("korea", null, PATH.keys[0]),
  pageSetup: hideAvatarNear,
  path: PATH,
};
