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
    // Film-only contact fix: the wall hiker (koreaVisitors city-wall-walker) walks through the gate tunnel on this exact
    // line and would pass through the lens, so he stands beside the path in front of the gate instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "city-wall-walker");
      for (const [k, v] of [["x", -43.6], ["z", 13.5], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
    }
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __film.run(3, 1000 / 60); } // draw the line once so nothing compiles mid-shot
    __kd.veilValue = __kdT.t[0].veil; __film.run(2, 1000 / 60);
  },
  frame: function (t) { const c = __kdT.t[Math.round(t * 60)]; __kd.veilValue = c.veil; __kd.hide("player-location-arrow", "village-player"); __film.cam = c; },
};
