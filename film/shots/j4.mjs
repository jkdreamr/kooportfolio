// j4: King Sejong plaza at night. Lamps lit, the pigeons by the statue burst up as the camera pushes in.
// The flock lifts when the walker comes within 3 units (KoreaPlaza.tsx); the (hidden) avatar is moved there at 0.2 s.
import { koreaNight } from "./_korea_night.mjs";
export default koreaNight({
  id: "j4",
  frames: 112,
  a: { pos: [-15.2, 0.7, 3.4], target: [-17.2, 3.2, -3.5], fov: 50 },
  b: { pos: [-15.9, 0.9, 2.2], target: [-17.2, 3.5, -3.5], fov: 50 },
  tick: function (t) { if (t >= 0.1) __film.teleport(-12.5, -8.6); },
});
