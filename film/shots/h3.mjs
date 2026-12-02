// h3: street-height glide along the garden lane: cottages with lit windows, villagers, the cat.
import { homeShot, secs } from "./_home.mjs";
const frames = 223, T = secs(frames);
export default homeShot({
  id: "h3", frames, hours: [6.3, 6.7],
  path: { rest: false, keys: [
    { t: 0, pos: [-34, 1.0, -1.5], target: [-14, 1.8, -5.5], fov: 42 },
    { t: T, pos: [-22, 1.2, -2.0], target: [-4, 2.0, -6.5], fov: 42 },
  ] },
});
