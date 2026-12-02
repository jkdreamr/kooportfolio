// r2 (112 f): part 2. Writing room (Home): one straight line, left to right, low over the writing desk (x -3.5..3.5,
// z -5.6..-2.4, things on it up to 2.2 m) and its typewriter's front key rows, passing the desk lamp on the left.
// No roll; the lens looks along the travel.
import { enter, hideAvatar, flight, tableFrame } from "./_reveal.mjs";
const TABLE = flight("r2", 112, [[-13, 2.75, -3.2], [8.5, 2.5, -3.4]], { fov: 50, pitch: 12 });
export default { id: "r2", frames: 112, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar, frame: tableFrame };
