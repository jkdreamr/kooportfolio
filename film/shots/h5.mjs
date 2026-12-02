// h5: begins dead level with the rail, edge on, travelling along it at train speed (the rail is a thin line across the
// centre of frame), then lifts and swings forward as the real train slides in underneath, and rides just above the
// carriage roofs along the north rim trestle. Real journey, progress 0.135 -> 0.402 at the real ride speed.
import { homeShot } from "./_home.mjs";
import { trainCam } from "./_rail.mjs";
const frames = 224, P0 = 0.215, RATE = 0.62; // the track is straight only from 0.215 to 0.385; at the real speed the bends swing the lens past 40 deg/s
// One move: the rig eases once from rail level beside the track to the carriage roofs while the lens turns once, one way,
// from square across the rail to straight down the track. No roll.
const T0 = 0.25, T1 = 3.73, K = 8;
const keys = [{ t: 0, lin: true, rel: 10, lat: 6, y: 1.42, across: 1, fov: 46 }];
for (let i = 0; i <= K; i++) { const u = i / K; keys.push({ t: T0 + (T1 - T0) * u, rel: 10 - 19.5 * u, lat: 6 * (1 - u), y: 1.42 + 3.38 * (1 - (1 - u) ** 3), across: 1 - u, fov: 46 + 14 * u }); }
keys.push({ ...keys[keys.length - 1], t: 3.95 });
export default homeShot({
  id: "h5", frames, hours: [7.2, 7.7], near: 0.1,
  extraSetup: `await home.ride(${P0})`,
  extraFrame: `home.seek(${P0} + ${RATE} * t / 14); ` + trainCam(P0, keys, frames, 10, RATE),
});
