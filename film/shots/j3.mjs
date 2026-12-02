// j3 (112 f): roof-skimming run on ONE straight line, heading west like j2: off the dark hall, over the red hall and the
// palace roofs with the eaves passing under the lens, then down onto the first Bukchon hanok ridge until it fills the lens.
// Level horizon, constant 27 units/s. Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()).
// Render with FILM_GL=swiftshader: llvmpipe stalls for minutes on single frames in Korea at dusk.
import { enterKorea } from "../lib/korea-day.mjs";
import { j3 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j3",
  frames: 112,
  async setup(page) { await enterKorea(page); await page.evaluate((T) => { window.__kdT = T; }, { t: j3.table, lantern: j3.lantern, passage: j3.passage }); },
  pageSetup: async function () { await __kd.dusk(__kdT.t[0]); await __kd.lantern(__kdT.lantern.pos, __kdT.lantern.R, __kdT.lantern.side, __kdT.lantern.ground); await __kd.passage(__kdT.t[0].pos, __kdT.t[0].target, __kdT.passage); __film.run(2, 1000 / 60); },
  frame: function (t) { __film.cam = __kdT.t[Math.round(t * 60)]; },
};
