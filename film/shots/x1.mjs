// x1: THE RUN, Korea leg. Night main street, a straight line due east (+x) at constant speed (12 m/s),
// lens level and along the line; the open air ahead (the tear's place, about [46, 2.2, -14.4]) is dead centre.
// [Ratchet & Clank 0:56-1:36]
import { koreaFlight } from "./_korea_night.mjs";

export const RUN = { speed: 12, height: 1.5, fov: 68 };
const T = (56 + 10) / 60, X0 = 8.5;
export default koreaFlight({
  id: "x1",
  frames: 56,
  points: [[X0, RUN.height, -14.4], [X0 + RUN.speed * T, RUN.height, -14.4]],
  flight: { fov: RUN.fov, posSmooth: 0, dirSmooth: 0 },
});
