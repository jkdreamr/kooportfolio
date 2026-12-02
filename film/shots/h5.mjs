// h5: begins dead level with the rail, edge on, travelling along it at train speed (the rail is a thin line across the
// centre of frame), then lifts and swings forward as the real train slides in underneath, and rides just above the
// carriage roofs along the north rim trestle. Real journey, progress 0.135 -> 0.402 at the real ride speed.
import { homeShot } from "./_home.mjs";
import { trainCam } from "./_rail.mjs";
const frames = 224, P0 = 0.135;
const keys = [
  { t: 0, rel: 10, lat: 6, y: 1.42, across: 1, fov: 40 },
  { t: 0.47, rel: 10, lat: 6, y: 1.42, across: 1, fov: 40 },
  { t: 1.1, rel: 4, lat: 3.2, y: 4.9, across: 0.35, fov: 52, roll: -7 },
  { t: 1.75, rel: -4.5, lat: 0, y: 4.7, across: 0, fov: 62, roll: 0 },
  { t: 3.9, rel: -9.5, lat: 0, y: 4.35, across: 0, fov: 64 },
];
export default homeShot({
  id: "h5", frames, hours: [7.2, 7.7], near: 0.1,
  extraSetup: `await home.ride(${P0})`,
  extraFrame: `home.seek(${P0} + t / 14); ` + trainCam(P0, keys, frames),
});
