// Ring 2 out (proof): the same gold fills the lens, and is the disc on the boiler front of the moving locomotive; the camera
// is rigid to the train on the disc's axis and draws back at a constant 7 units/s, disc centre at the frame centre.
// Device 10: the last 4 frames whip 90 degrees into the cut to the nose mount (h5).
import { homeShot } from "./_home.mjs";
import { R5, P0 } from "./_ride.mjs";
import { RING } from "./_ring.mjs";
const frames = 112;
export default homeShot({ id: "ra2", frames, hours: [7.3, 7.5], near: 0.05, extraSetup: `await home.ride(${P0}); ` + RING,
  extraFrame: R5.code + ` { const g = window.__ring.disc(); window.__ring.look(g, 0.12 + g.r * 0.4 + 7 * Math.max(0, t - 6 / 60), 55, (Math.PI / 2) * Math.max(0, t * 60 - (${frames} - 4)) / 4); }` });
