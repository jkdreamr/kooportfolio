// r2 (112 f, 4 beats): relay push, station 2. Writing room (Home): down the room's centre line straight at the page in
// the typewriter (1.55 m wide, at [0, 2.53, -4.42]) from 3.0 to 4.2 m/s, ending over the keys with the page at 60%.
import { enter, hideAvatar, relay, tableFrame } from "./_reveal.mjs";
const TABLE = relay("r2", 112, [0, 2.53, -4.32], 1.55, 3.0, 4.2);
export default { id: "r2", frames: 112, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar, frame: tableFrame };
