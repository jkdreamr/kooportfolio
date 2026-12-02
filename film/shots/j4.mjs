// j4: King Sejong plaza at night. Lamps lit, the pigeons by the statue burst up as the camera pushes in.
// The flock lifts when the walker comes within 3 units (KoreaPlaza.tsx); the (hidden) avatar is moved there at 0.2 s.
import { koreaNight } from "./_korea_night.mjs";
export default koreaNight({
  id: "j4",
  frames: 112,
  a: { pos: [-13.2, 0.6, -0.6], target: [-15.4, 2.4, -8], fov: 50 },
  b: { pos: [-13.4, 0.75, -1.8], target: [-15.4, 2.9, -8], fov: 50 },
  tick: function (t) { if (t >= 0.2) __film.teleport(-12.0, -5.5); },
});
