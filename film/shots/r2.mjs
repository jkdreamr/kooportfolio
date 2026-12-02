// r2 (112 f) [Mario 0:31.9-0:36.3: zoom +21 %/s constant, pan +2 %w/s]: Writing room (Home). A straight constant
// push, left to right, at the writing desk (x -3.5..3.5, z -5.6..-2.4, things on it up to 2.2 m), arriving low over
// its typewriter's front key rows with the desk lamp on the left. No roll; the lens looks along the travel.
import { enter, hideAvatar, flight, tableFrame } from "./_reveal.mjs";
const TABLE = flight("r2", 112, [[-10, 2.75, -3.2], [-0.5, 2.62, -3.3]], { fov: 50, pitch: 12 });
export default { id: "r2", frames: 112, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar, frame: tableFrame };
