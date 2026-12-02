// h6: hard mounts continued (see _ride.mjs): wheel line, window line, roofs, then the last carriage body covers the lens.
import { homeShot } from "./_home.mjs";
import { R6, P0, H6 } from "./_ride.mjs";
export default homeShot({ id: "h6", frames: H6, hours: [7.7, 8.0], near: 0.1, extraSetup: `await home.ride(${P0})`, extraFrame: R6.code });
