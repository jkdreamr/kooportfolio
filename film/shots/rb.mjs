// Ring 3 (proof): rigid to the moving train, straight in along the axle of an engine wheel with one ease-in until the gold
// hub fills the lens; the move ends just behind the front face of the spoke bar, 2.5 cm off the hub face (the exit ring for Stanford). The wheel turns with the real ride.
import { homeShot } from "./_home.mjs";
import { R5, P0 } from "./_ride.mjs";
import { RING } from "./_ring.mjs";
const frames = 140, D0 = 2.8, D1 = 0.06, HOLD = 8;
export default homeShot({ id: "rb", frames, hours: [7.5, 7.7], near: 0.01, extraSetup: `await home.ride(${P0}); ` + RING,
  extraFrame: R5.code + ` { const g = window.__ring.hub(0), u = Math.min(1, t * 60 / ${frames - HOLD}); window.__ring.look(g, ${D0} + ${D1 - D0} * (0.35 * u + 0.65 * u * u), 55); }` });
