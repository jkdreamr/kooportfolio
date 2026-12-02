// j3 (97 delivered frames): ONE straight line east down the Han at water level while the day falls to dusk: fountain and
// bridge behind, boats, the ferry, the stone canal, up toward the real paper lanterns of the gate at the river mouth.
// Camera table: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enterKorea } from "../lib/korea-day.mjs";
import { j3 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j3",
  frames: 194,
  async setup(page) { await enterKorea(page); await page.evaluate((T) => { window.__kdT = T; }, { t: j3.table }); },
  pageSetup: async function () {
    await __kd.dusk(__kdT.t[0], __kdT.t[0].hour); __kd.clock(__kdT.t[0].hour);
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __film.run(3, 1000 / 60); }
  },
  frame: function (t) { const c = __kdT.t[Math.round(t * 60)]; __kd.hourValue = c.hour; __kd.hide("player-location-arrow", "village-player"); __film.cam = c; },
};
