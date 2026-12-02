// h1: out of the far haze (first frames near-white), Home and its satellite islets at three haze depths, already diving
// at the island on the line h2 continues. The app never has two main islands in one scene, so the depths are Home's own.
import { homeShot } from "./_home.mjs";
import { flight, flightFrames } from "./_flight.mjs";
const frames = 224;
const fly = flight([
  { t: 0, p: [330, 215, 345], fov: 44 },
  { t: 1.2, p: [200, 124, 208], fov: 46 },
  { t: 2.5, p: [118, 68, 118], fov: 48 },
  { t: 3.733, p: [72, 41, 67.5], fov: 50 },
  { t: 3.9, p: [66.5, 37.6, 62.2], fov: 50 },
], { look: 30, bank: 0 });
export default homeShot({ id: "h1", frames, hours: [5.6, 5.9], warm: 20, extraFrame: flightFrames(fly, 0, frames) });
