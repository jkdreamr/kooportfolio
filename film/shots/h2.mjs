// h2: rise from under the island past a waterfall and the turning water wheel, cresting the rim to the village.
import { homeShot, secs } from "./_home.mjs";
const frames = 223, T = secs(frames);
export default homeShot({
  id: "h2", frames, hours: [5.9, 6.3],
  path: { rest: false, keys: [
    { t: 0, pos: [38, -30, 44], target: [22, -12, 12], fov: 40 },
    { t: T * 0.45, pos: [37, -13, 42], target: [21, -5, 12], fov: 40 },
    { t: T * 0.8, pos: [35, 1, 40], target: [14, 1, 0], fov: 40 },
    { t: T, pos: [33, 8, 38], target: [4, 3, -18], fov: 40 },
  ] },
});
