// j3 (112 f): low pass east along the main street at dusk: skimming the Bukchon hanok tiles, then lifting over
// the Gyeongbokgung gate roof with the city towers ahead.
import { enterKorea } from "../lib/korea-day.mjs";
export default {
  id: "j3",
  frames: 112,
  setup: enterKorea,
  pageSetup: async function () {
    await __kd.dusk({ pos: [-52, 5, -12], target: [-28, 6, -20], fov: 45, near: 0.3 });
  },
  frame: function (t) {
    const { glide, bez, lerp3 } = __kd, w = glide(t / (112 / 60), 0.4);
    __film.cam = {
      pos: bez([-52, 5, -12], [-39, 5.2, -13], [-27, 9.6, -14.5], w),
      target: lerp3([-28, 6, -20], [-3, 7, -21], w),
      fov: 45, near: 0.3,
    };
  },
};
