// x1: THE RUN, Korea leg. Night main street, due east (+x), constant heading and speed (12 m/s),
// lens yawed a little left of the heading so the street streams right to left and the open air
// ahead (the tear's place, about [46, 2.2, -14.4]) sits right of centre. [Ratchet & Clank 0:56-1:36]
import { koreaFlight } from "./_korea_night.mjs";

export const RUN = { speed: 12, height: 1.5, yaw: 0.2, fov: 68 };
const T = (56 + 8) / 60, X0 = 8.5;
export default koreaFlight({
  id: "x1",
  frames: 56,
  points: [[X0, RUN.height, -14.4], [X0 + RUN.speed * T, RUN.height, -14.4]],
  flight: { ahead: 8, fov: RUN.fov, yaw: RUN.yaw, bank: 0 },
});
