// h3: street-height glide along the garden lane: cottages with lit windows, villagers, the cat.
import { homeShot, secs } from "./_home.mjs";
const frames = 223, T = secs(frames);
export default homeShot({
  id: "h3", frames, hours: [6.3, 6.7],
  // The cat keeps to the (hidden) avatar: park the avatar up the street so the cat stays in mid-ground, not in the lens.
  extraSetup: "window.__film.teleport(-18.5, -5.6); home.warm(10)",
  path: { rest: false, keys: [
    { t: 0, pos: [-30, 1.0, -2.6], target: [-12, 1.8, -8.5], fov: 42 },
    { t: T, pos: [-24.2, 1.15, -2.6], target: [-6.5, 2.0, -8.3], fov: 42 },
  ] },
});
