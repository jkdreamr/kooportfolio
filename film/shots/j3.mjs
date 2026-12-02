// Render with FILM_GL=swiftshader: llvmpipe stalls for minutes on single frames in Korea at dusk.
// j3 (112 f): low pass east along the main street at dusk: skimming the Bukchon hanok tiles, then lifting over
// the Gyeongbokgung gate roof with the city towers ahead.
import { enterKorea } from "../lib/korea-day.mjs";
export default {
  id: "j3",
  frames: 112,
  setup: enterKorea,
  pageSetup: async function () {
    await __kd.dusk({ pos: [-50, 4.6, -14.4], target: [-25, 6, -18], fov: 45, near: 0.3 });
  },
  frame: function (t) {
    const { glide, bez, lerp3 } = __kd, w = glide(t / (112 / 60), 0.4);
    __film.cam = {
      pos: bez([-50, 4.6, -14.4], [-38, 4.8, -14.4], [-27, 9.8, -13.5], w),
      target: lerp3([-25, 6, -18], [-3, 7, -21], w),
      fov: 45, near: 0.3,
    };
  },
};
