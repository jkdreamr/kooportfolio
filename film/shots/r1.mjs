// r1 (112 f) [GTA VI 0:43.9-0:45.0: zoom +32 %/s, pan -11 %w/s, tilt -5, level, constant]: Cognition office (Korea).
// A push with one constant diagonal: the lens holds its heading on the Devin desks and monitors under the Cognition
// sign while the camera moves forward and to the left at constant speed. No roll.
import { enter, hideAvatar, track, tableFrame } from "./_reveal.mjs";
const TABLE = track("r1", 112, [-10.5, 2.3, 16.3], [-7.25, 2.15, 11.8], { yaw: 56.7, pitch: 6, fov: 50 });
export default { id: "r1", frames: 112, setup: enter("korea", "cognition", TABLE), pageSetup: hideAvatar, frame: tableFrame };
