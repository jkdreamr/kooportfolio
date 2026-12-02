// h1: out of peach haze, the Home island at dawn with its waterfalls off the south rim. Slow push in.
import { homeShot, secs } from "./_home.mjs";
const frames = 224, T = secs(frames);
export default homeShot({
  id: "h1", frames, hours: [5.6, 5.9],
  path: { rest: false, keys: [
    { t: 0, pos: [-109, 34, 105], target: [-4, -7, -10], fov: 30 },
    { t: T, pos: [-84, 25, 75], target: [-4, -6, -10], fov: 30 },
  ] },
});
