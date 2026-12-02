// r1 (112 f, 4 beats): relay push, station 1. Cognition office (Korea): straight at the right-hand Devin monitor
// (2.65 m wide, screen at z 10.88) from 1.6 to 3.0 m/s; the cut is the frame where the screen fills 60% of the width.
import { enter, hideAvatar, relay, tableFrame } from "./_reveal.mjs";
const TABLE = relay("r1", 112, [-0.05, 2.38, 10.88], 2.65, 1.6, 3.0);
export default { id: "r1", frames: 112, setup: enter("korea", "cognition", TABLE), pageSetup: hideAvatar, frame: tableFrame };
