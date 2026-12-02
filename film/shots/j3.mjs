// j3 (112 f): roof-skimming run, same speed and heading as the end of j2. North along the Bukchon hanok ridges with the
// eaves passing under the lens, a hard banked right turn at the palace gate, over its two tiled roofs and the red roof
// beyond, and out with the next building's wall rising to fill the lens (a wipe for the cut). About 28 units/s.
// Render with FILM_GL=swiftshader: llvmpipe stalls for minutes on single frames in Korea at dusk.
import { enterKorea } from "../lib/korea-day.mjs";
export default {
  id: "j3",
  frames: 112,
  setup: enterKorea,
  pageSetup: async function () {
    window.__kdPath = __kd.path([[-37.5, 4.4, 3], [-37.5, 4.3, -6], [-37, 4.5, -13], [-34, 5.6, -18.5], [-28, 7.6, -20.5], [-21, 8.6, -20], [-13, 7.6, -20], [-6, 7.2, -20], [2, 10, -20]], { ahead: 8, bank: 0.5, maxRoll: 0.24, lift: -1.2 });
    await __kd.dusk(__kdPath.cam(0, { fov: 70, near: 0.1 }));
  },
  frame: function (t) {
    __film.cam = __kdPath.cam(t * 28, { fov: 70, near: 0.1 });
  },
};
