// ht: the one train shot (owner review: exactly one, at most 3 s). One hard mount on the real train for the whole shot:
// over the boiler front, nose in the lower centre, looking along the viaduct; no reframes. 180 table frames = 90 at 30 fps.
import { homeShot } from "./_home.mjs";
import { mountCam } from "./_rail.mjs";
import { P0 } from "./_ride.mjs";
const K = +(process.env.TK || 1), N = 180, frames = K > 1 ? Math.floor(N / K) : N;
const R = mountCam(P0, 0, [{ from: 0, rel: 0.2, lat: 0, y: 4.6, pitch: -16, fov: 70 }], N);
export default homeShot({ id: "ht", frames, preroll: 100000, hours: [7.3, 7.5], near: 0.1, extraSetup: `await home.ride(${P0})`, extraFrame: K > 1 ? R.code.replace("Math.round(t * 60)", "Math.round(t * 60) * " + K) : R.code });
