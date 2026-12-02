// h6s: h6 for the ring chain cut. Same hard mounts (wheel line, window line, roofs) without the last one; on the roof mount
// chimney steam (film-only, _ring.mjs steamOut) blows back along the train and whites out the lens on the last 3 frames (30 fps),
// the cover into the wheel-hub move (rb). Timeline length 168 frames (60 fps), 84 at 30 fps.
import { homeShot } from "./_home.mjs";
import { R6, P0 } from "./_ride.mjs";
import { STEAM_SETUP, steamOut } from "./_ring.mjs";
export default homeShot({ id: "h6s", frames: 168, hours: [7.7, 7.925], near: 0.1, extraSetup: `await home.ride(${P0}); ` + STEAM_SETUP, extraFrame: R6.code + steamOut(112, 164, 162) });
