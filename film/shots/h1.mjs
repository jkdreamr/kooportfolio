// h1: the fall onto Home at dawn (see _take.mjs). No roll. The engine has no cloud layer to fall through: its clouds
// are billboards on a horizon ring that travels with the camera.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { fly, H1 } from "./_take.mjs";
export default homeShot({ id: "h1", frames: H1, hours: [5.6, 5.9], warm: 20, extraFrame: flightFrames(fly, 0, H1, 8) });
