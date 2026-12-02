// h4: ONE TAKE part 3. Hidden join in the theater door: the real theater interior scene, entered already moving,
// weaving low between the seats down the aisle until the screen fills the frame.
import { homeShot } from "./_home.mjs";
import { flight, flightFrames } from "./_flight.mjs";
const frames = 223;
const fly = flight([
  { t: 0, p: [0, 1.5, 10.3] },
  { t: 0.9, p: [0.9, 1.4, 7.4] },
  { t: 1.6, p: [-1.3, 1.25, 5] },
  { t: 2.3, p: [1.3, 1.25, 0] },
  { t: 3.0, p: [0, 1.9, -4] },
  { t: 3.717, p: [0, 3.3, -6.6] },
  { t: 3.9, p: [0, 3.5, -7.1] },
], { look: 4, fov: 62 });
export default homeShot({
  id: "h4", frames, hours: [6.7, 6.7], warm: 2, near: 0.1,
  extraSetup: "window.__film.go('theater'); await new Promise((r) => setTimeout(r, 9000)); window.__film.run(30); await new Promise((r) => setTimeout(r, 4000)); window.__film.run(30)",
  extraFrame: flightFrames(fly, 0, frames),
});
