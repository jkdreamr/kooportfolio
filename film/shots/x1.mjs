// x1: the opening street run. Night main street, a straight line due east (+x) at constant speed (12 m/s),
// lens level and along the line.
// [Ratchet & Clank 0:56-1:36]
import { koreaFlight } from "./_korea_night.mjs";

export const RUN = { speed: 12, height: 1.5, fov: 68 };
const FRAMES = 146, T = (FRAMES + 10) / 60, X0 = 8.5;
const shot = koreaFlight({
  id: "x1",
  frames: FRAMES,
  points: [[X0, RUN.height, -14.4], [X0 + RUN.speed * T, RUN.height, -14.4]],
  flight: { fov: RUN.fov, posSmooth: 0, dirSmooth: 0 },
});
shot.preroll = 1000; // a resumed render replays the whole shot
export default shot;
