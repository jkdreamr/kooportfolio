// h5: the real Home train pulls out of the station and crosses the rim trestle past a low trackside camera
// that pans with it; the Town Hall tower slides in behind the carriages. Real journey, progress 0.045 -> 0.312.
import { homeShot } from "./_home.mjs";
const frames = 224;
export default homeShot({
  id: "h5", frames, hours: [7.2, 7.7],
  extraSetup: "await home.ride(0.045)",
  extraFrame: `
    const u = t / ${frames / 60};
    home.seek(0.045 + t / 14);
    const c = home.cars(), E = c[0], M = c[1];
    window.__film.cam = {
      pos: [-42 + 8 * u, 2.3 + 0.6 * u, -66.5 + 2 * u],
      target: [0.6 * E[0] + 0.4 * M[0], E[1] + 1.3, 0.6 * E[2] + 0.4 * M[2]],
      fov: 40,
    };
  `,
});
