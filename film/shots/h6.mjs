// h6: from the roofs, swing out and down beside the real train as it runs for the bright journey haze; the camera drops
// back along the cars and the last carriage body wipes the lens on the final beat, leaving plain haze.
// Real journey, progress 0.2195 -> 0.485 (always before the world swap at 0.50).
import { homeShot } from "./_home.mjs";
import { trainCam } from "./_rail.mjs";
const frames = 223, P0 = 0.215, RATE = 0.62; // the track is straight only from 0.215 to 0.385; at the real speed the bends swing the lens past 40 deg/s
// One straight chase: on the track centreline behind the train, closing on it at constant speed until the rear wall of
// the last carriage (cars sit 5.5 apart behind the engine) covers the lens. No roll, lens down the track.
const keys = [
  { t: 0, lin: true, rel: -34, lat: 0, y: 2.1, ty: 2.1, fov: 60 },
  { t: 3.717, rel: -12.95, lat: 0, y: 2.1, ty: 2.1, fov: 60 },
  { t: 3.95, rel: -12.95, lat: 0, y: 2.1, ty: 2.1, fov: 60 },
];
export default homeShot({
  id: "h6", frames, hours: [7.7, 8.0], near: 0.1,
  extraSetup: `await home.ride(${P0})`,
  extraFrame: `home.seek(${P0} + ${RATE} * t / 14); ` + trainCam(P0, keys, frames, 10, RATE),
});
