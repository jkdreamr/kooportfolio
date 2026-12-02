// j2 (223 f): in fast over the rim, FPV. Dives from the jet's height (j1's heading) to the lip of the Han waterfall, through the lantern gate and the canal under the
// footbridge, flat out along the river past the ferry, under the fountain bridge between its piers, then up and out
// over the embankment with N Seoul Tower and the peaks ahead. Constant speed (about 33 units/s), banking into the turns.
// Reference: Flight Simulator inside/outside pair (refs-game-trailers section 10): j1 rides the airframe, j2 is the place it flew to, from outside.
// Render with FILM_GL=swiftshader: llvmpipe stalls for minutes on single frames in Korea at dusk.
import { enterKorea } from "../lib/korea-day.mjs";
export default {
  id: "j2",
  frames: 223,
  setup: enterKorea,
  pageSetup: async function () {
    window.__kdPath = __kd.path([[102, 7, 41], [92, 2.5, 41], [84, -0.3, 41], [77, -1.3, 41], [70, -1.3, 41], [63, -1.3, 40.6], [52, -1.2, 37], [38, -1.1, 33.5], [24, -1.1, 32.5], [12, -1.1, 32.5], [2, -1, 31.5], [-6, 0.5, 29], [-13, 3.6, 22], [-20, 6.5, 10]], { ahead: 9, bank: 0.5, maxRoll: 0.22 });
    await __kd.dusk(__kdPath.cam(0, { fov: 62, near: 0.1 }));
  },
  frame: function (t) {
    __film.cam = __kdPath.cam((t * __kdPath.length) / (223 / 60), { fov: 62, near: 0.1 });
  },
};
