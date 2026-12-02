// Ring 3: rigid to the moving train, straight in along the axle of an engine wheel with one ease-in until the gold hub fills
// the lens; the move ends just behind the front face of the spoke bar (the exit ring for Stanford). The wheel turns with the
// real ride. It opens inside a puff of chimney steam left in the air (film-only, _ring.mjs steamIn), the cover from h6s.
import { homeShot } from "./_home.mjs";
import { RW, P0 } from "./_ride.mjs";
import { RING, STEAM_SETUP, steamIn } from "./_ring.mjs";
const frames = 196, D0 = 2.8, D1 = 0.06, HOLD = 8;
export default homeShot({ id: "rb", frames, hours: [7.925, 8.1], near: 0.01, extraSetup: `await home.ride(${P0}); ` + RING + "; " + STEAM_SETUP,
  extraFrame: RW.code + ` { const g = window.__ring.hub(0), u = Math.min(1, t * 60 / ${frames - HOLD}); window.__ring.look(g, ${D0} + ${D1 - D0} * (0.35 * u + 0.65 * u * u), 55); }` + steamIn() });
