// j3 (97 delivered frames): ONE straight line east at 2 m by day, the normal world: the hanok lane, the school trip, the
// shop fronts and the market street, still moving on the last frame (straight cut out; korea-night continues).
// Camera table: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enterKorea } from "../lib/korea-day.mjs";
import { j3 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j3",
  frames: 194,
  async setup(page) { await enterKorea(page); await page.evaluate((T) => { window.__kdT = T; }, { t: j3.table }); },
  pageSetup: async function () {
    await __kd.dusk(__kdT.t[0], 15); __kd.clock(15);
    // Film-only contact fix: the grandmother (koreaVisitors hanok-grandmother) walks down the middle of the lane on this
    // line and would pass through the lens, so she stands at the side of the lane instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "hanok-grandmother");
      for (const [k, v] of [["x", -44], ["z", -13.9], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
    }
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __film.run(3, 1000 / 60); }
  },
  frame: function (t) { __kd.hide("player-location-arrow", "village-player"); __film.cam = __kdT.t[Math.round(t * 60)]; },
};
