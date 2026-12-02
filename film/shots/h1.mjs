// h1: a fall. High above Home at dawn, looking steeply down the fall line and rolling; the island fills the frame inside
// bar 1; the camera flares out over the south-east rim past the falls and banks hard round onto the exact position,
// heading and speed h2 starts with. The engine has no cloud layer to fall through (its clouds are billboards on a
// horizon ring that travels with the camera).
import { homeShot } from "./_home.mjs";
import { flight, flightFrames } from "./_flight.mjs";
const frames = 224;
const base = flight([
  { t: 0, p: [-30, 170, -45], fov: 56 },
  { t: 1.5, p: [34, 52, 14], fov: 56 },
  { t: 2.0, p: [62, 46, 38] },
  { t: 2.4, p: [84, 44, 60] },
  { t: 2.75, p: [92, 43, 74] },
  { t: 3.0, p: [85, 41, 82] },
  { t: 3.35, p: [74, 39, 72] },
  { t: 3.733, p: [64, 36, 60], fov: 50 },
  { t: 3.9, p: [60.66, 32.2, 57.06], fov: 51 },
], { look: 12, bank: 3, maxRoll: 45, fov: 54 });
const fly = (f) => { const c = base(f), u = Math.max(0, 1 - f / 60 / 1.4); return { ...c, roll: c.roll + 110 * u * u * (3 - 2 * u) }; };
export default homeShot({ id: "h1", frames, hours: [5.6, 5.9], warm: 20, extraFrame: flightFrames(fly, 0, frames) });
