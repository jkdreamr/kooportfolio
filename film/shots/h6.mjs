// h6: chase the real train from behind and above its last carriage as it runs along the rim into the bright
// sea haze of the journey (progress 0.23 -> 0.485, held there inside the haze, always before the world swap at 0.50); ends on plain haze.
import { homeShot } from "./_home.mjs";
const frames = 223;
export default homeShot({
  id: "h6", frames, hours: [7.7, 8.0],
  extraSetup: "await home.ride(0.23)",
  extraFrame: `
    const u = home.smooth(Math.min(1, t / ${frames / 60}));
    home.seek(0.23 + t / 14);
    const c = home.cars(), E = c[0], L = c[c.length - 1];
    let dx = E[0] - L[0], dz = E[2] - L[2];
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const side = 4.6 - 2 * u, up = 3.8 + 1.8 * u, back = 6 + 4 * u;
    window.__film.cam = {
      pos: [L[0] - dx * back + dz * side, L[1] + up, L[2] - dz * back - dx * side],
      target: [E[0] + dx * 2, E[1] + 0.8, E[2] + dz * 2],
      fov: 46,
    };
  `,
});
