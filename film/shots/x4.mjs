// x4 (55 f): THE RUN, left to right down the Korea night street on one shallow arc that closes on the Cognition
// office's front until its door and wall fill the lens (the wipe into r1). No roll; the lens looks along the travel.
// The paper tear at the start is a compositing pass, not rendered here.
import { enter, hideAvatarNear, flight, tableFrame } from "./_reveal.mjs";
const TABLE = flight("x4", 55, [[-19, 2.0, -10.8], [-7, 1.8, -12.2], [2.6, 1.5, -16.15]], { fov: 50, smooth: 0.3 });
export default { id: "x4", frames: 55, setup: enter("korea", null, TABLE), pageSetup: hideAvatarNear, frame: tableFrame };
