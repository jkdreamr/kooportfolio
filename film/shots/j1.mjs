// j1 (56 delivered frames, 4 beats): the real Home -> Korea jet journey, the jet climbing out over Home in bright daylight,
// seen 3/4 from the front by a camera flying ahead of it with a lens that never turns; it grows and its right wing passes
// over the lens, the shadowed underside filling the picture. j2 (Korea) opens under that wing: transition #9.
// Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()). Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j1 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j1",
  frames: 112,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j1.table, p: j1.p });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Hold the ride at the start of the shot while assets settle in real time.
    await page.evaluate(() => { window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = __kdT.p[0]; }, 100); });
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(15);
    __kd.hide("player-location-arrow");
    await __kd.veil(0);
    __film.cam = __kdT.t[0];
    for (let i = 0; i < 6; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const i = Math.round(t * 60);
    __qa.journey.seek = __kdT.p[i] - 1 / fps / 18; // the ride advances one frame (dt / 18 s) after the seek
    __kd.hide("player-location-arrow");
    __film.cam = __kdT.t[i];
  },
};
