// x3 (THE RUN): head-height run east along Home's main street at dawn, constant heading and speed (19 units/s), the lens
// turned 28 degrees off the heading so the street streams left to right toward the open air at its far end.
import { homeShot } from "./_home.mjs";
const frames = 56, V = 19, yaw = (28 * Math.PI) / 180;
export default homeShot({
  id: "x3", frames, hours: [5.7, 5.75], near: 0.1,
  extraSetup: "window.__film.teleport(4, -16.4); home.warm(3)",
  extraFrame: `{ const x = -33 + ${V} * t; window.__film.cam = { pos: [x, 1.7, -16.3], target: [x + ${(10 * Math.cos(yaw)).toFixed(3)}, 1.9, -16.3 - ${(10 * Math.sin(yaw)).toFixed(3)}], fov: 60 }; }`,
});
