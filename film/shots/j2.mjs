// j2 (98 delivered frames): Korea by day on ONE straight line east at head height: out of the haze off the west rim,
// through the arch of Sungnyemun and along the promenade past the plaza, its people and the street stalls.
// Camera table: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enterKorea } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j2",
  frames: 196,
  async setup(page) { await enterKorea(page); await page.evaluate((T) => { window.__kdT = T; }, { t: j2.table }); },
  pageSetup: async function () {
    await __kd.dusk(__kdT.t[0], 15); __kd.clock(15); await __kd.veil(0);
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __film.run(3, 1000 / 60); } // draw the line once so nothing compiles mid-shot
    __kd.veilValue = __kdT.t[0].veil; __film.run(2, 1000 / 60);
  },
  frame: function (t) { const c = __kdT.t[Math.round(t * 60)]; __kd.veilValue = c.veil; __kd.hide("player-location-arrow", "village-player"); __film.cam = c; },
};
