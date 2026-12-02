// h6: from the roofs, swing out and down beside the real train as it runs for the bright journey haze; the camera drops
// back along the cars and the last carriage body wipes the lens on the final beat, leaving plain haze.
// Real journey, progress 0.2195 -> 0.485 (always before the world swap at 0.50).
import { homeShot } from "./_home.mjs";
import { trainCam } from "./_rail.mjs";
const frames = 223, P0 = 0.2195;
const keys = [
  { t: 0, rel: -9.5, lat: 0, y: 4.35, fov: 64 },
  { t: 1.2, rel: -2, lat: -2.7, y: 2.5, ty: 2.2, tlat: -0.6, fov: 64, roll: 6 },
  { t: 2.85, rel: -7.5, lat: -2.2, y: 2.2, ty: 2.1, tlat: -0.6, fov: 64, roll: 0 },
  { t: 3.3, rel: -14.5, lat: -1.3, y: 1.9, ty: 2.0, tlat: -0.9, fov: 66 },
  { t: 3.9, rel: -21, lat: -1.3, y: 1.9, ty: 2.0, tlat: -0.9, fov: 66 },
];
export default homeShot({
  id: "h6", frames, hours: [7.7, 8.0], near: 0.1,
  extraSetup: `await home.ride(${P0})`,
  extraFrame: `home.seek(${P0} + t / 14); ` + trainCam(P0, keys, frames),
});
