// j2 (98 delivered frames): Korea by day on ONE straight line east at z = 12. Pop-up moment (film/POPUP.md): the island
// lies flat as white paper and stands up ahead of the camera in beat steps; SEOUL stands up in paper letters across the
// path on the bar line and the camera flies between the E and the O, through the arch of Sungnyemun, into the plaza.
// Camera table and radii: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enterKorea } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
export default {
  id: "j2",
  frames: 196,
  async setup(page) {
    await enterKorea(page);
    await page.evaluate((T) => { window.__kdT = T; }, { t: j2.table, r: j2.radii, title: j2.title, centre: j2.centre });
    await page.evaluate(`(async () => ${POPUP})()`);
    await page.evaluate(`(async () => ${LETTERS})()`);
  },
  pageSetup: async function () {
    await __kd.dusk(__kdT.t[0], 15); __kd.clock(15); await __kd.veil(0);
    // Film-only contact fix: the wall hiker (koreaVisitors city-wall-walker) walks through the gate tunnel on this exact
    // line and would pass through the lens, so he stands beside the path in front of the gate instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "city-wall-walker");
      for (const [k, v] of [["x", -43.6], ["z", 13.5], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
    }
    // SEOUL across the path, facing the camera (west), the opening after the E centred on the line.
    {
      const T = __kdT.title, id = "seoul", add = (z) => __letters.add({ id, text: "SEOUL", at: [T.x, 0, z], heading: -Math.PI / 2, height: 4.2, gap: 2.6, gapAfter: 1 });
      add(T.z);
      const h = __letters.all[id].hinges, g = h[1].position.x + (h[2].position.x - h[1].position.x) * 0.47; // word-axis offset of the opening
      add(T.z - g);
    }
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __popup.set({ centre: __kdT.centre, radius: 400 }); __letters.pop("seoul", 9); __film.run(3, 1000 / 60); } // draw the line once so nothing compiles mid-shot
    __popup.set({ centre: __kdT.centre, radius: __kdT.r[0] }); __letters.pop("seoul", -1); __film.run(2, 1000 / 60);
  },
  frame: function (t) {
    const i = Math.round(t * 60), c = __kdT.t[i];
    __popup.set({ centre: __kdT.centre, radius: __kdT.r[Math.min(i, __kdT.r.length - 1)], soft: 5 });
    __letters.pop("seoul", (i - __kdT.title.from) / (27.905 / 4));
    __kd.hide("player-location-arrow", "village-player");
    __film.cam = c;
  },
};
