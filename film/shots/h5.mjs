// h5: hard mount on the real train (see _ride.mjs): rail-level ahead of the nose, then on the engine. Opens on the second
// half of the whip h4 ends with. Real journey, always before the world swap at 0.50.
import { homeShot } from "./_home.mjs";
import { R5, P0, H5 } from "./_ride.mjs";
export default homeShot({ id: "h5", frames: H5, hours: [7.3, 7.7], near: 0.1, extraSetup: `await home.ride(${P0})`, extraFrame: R5.code });
