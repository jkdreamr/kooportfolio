// Render with FILM_GL=swiftshader: llvmpipe stalls for minutes on single frames in Korea at dusk.
// j2 (223 f): Korea revealed at dusk (hour 18.6). The camera starts below the south-east rim wall with only the
// tower tops on the skyline, then cranes up and pushes in until the peaks, N Seoul Tower, the palace roofs and
// both Han River basins are laid out underneath.
import { enterKorea } from "../lib/korea-day.mjs";
export default {
  id: "j2",
  frames: 223,
  setup: enterKorea,
  pageSetup: async function () {
    await __kd.dusk({ pos: [82, 4, 132], target: [-20, 18, -20], fov: 30, near: 1 });
  },
  frame: function (t) {
    const { glide, bez, lerp3 } = __kd, w = glide(t / (223 / 60));
    __film.cam = {
      pos: bez([82, 4, 132], [74, 21, 120], [58, 29, 100], w),
      target: lerp3([-20, 18, -20], [-30, 9, -25], w),
      fov: 30, near: 1,
    };
  },
};
