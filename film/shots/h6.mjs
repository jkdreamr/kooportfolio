// h6: the site's own journey chase camera drops in behind the red carriage roofs as the train runs along the
// north rim, and the journey's sea-fog veil closes to bright haze (ride progress stays below the 0.50 world swap).
import { homeShot } from "./_home.mjs";
const frames = 223;
export default homeShot({
  id: "h6", frames, hours: [7.7, 8.0],
  // Hold the ride at the start progress for 4 s so the site's damped chase camera has settled before frame 0.
  extraSetup: "await home.ride(0.205); window.__film.cam = null; home.skip = true; for (let i = 0; i < 120; i++) { window.__qa.journey.seek = 0.205; window.__film.step(1000 / 30); } home.skip = false; window.__film.run(2, 0.001)",
  extraFrame: "window.__film.cam = null; window.__qa.journey.seek = Math.min(0.485, 0.205 + t / 14);",
});
