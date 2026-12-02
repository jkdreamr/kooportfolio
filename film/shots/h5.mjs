// h5: the steam train pulls out of Home station (the real journey to Stanford); the camera starts low beside the
// carriages on the sea side and rises over the red roofs as the train gathers speed along the trestle.
import { homeShot } from "./_home.mjs";
const frames = 224;
export default homeShot({
  id: "h5", frames, hours: [7.2, 7.7],
  extraSetup: "await home.ride(0.012); home.settle = 1",
  extraFrame: `
    const u = home.smooth(Math.min(1, t / ${frames / 60}));
    home.seek(0.012 + t / 14);
    const c = home.cars(), E = c[0], M = c[1], L = c[c.length - 1];
    let dx = E[0] - L[0], dz = E[2] - L[2]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const side = 4.6 - 3.4 * u, up = 2.3 + 2.9 * u, back = 6.5 + 5.5 * u;
    window.__film.cam = {
      pos: [M[0] - dx * back + dz * side, M[1] + up, M[2] - dz * back - dx * side],
      target: [E[0] + dx * 5 * u, E[1] + 1.6 + 0.4 * u, E[2] + dz * 5 * u], fov: 46,
    };`,
});
