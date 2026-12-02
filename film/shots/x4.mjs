// x4 (55 f) [Ratchet 1:32.4-1:34.5, through the rift: zoom +12 %/s, tilt +18 %h/s, pan 0, level]: out of the paper
// tear (a compositing pass, not rendered here) and straight at the Cognition office's front door on the Korea night
// street, on axis, the lens pitching up into the doorway. No pan, no roll, constant speed.
import { enter, hideAvatarNear, track, tableFrame } from "./_reveal.mjs";
const TABLE = track("x4", 55, [4.5, 1.75, -9.6], [4.5, 1.7, -11.6], { yaw: 0, pitch: [7, -4], fov: 50 });
export default { id: "x4", frames: 55, setup: enter("korea", null, TABLE), pageSetup: hideAvatarNear, frame: tableFrame };
