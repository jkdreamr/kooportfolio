// j1 (84 delivered frames): the real Home -> Korea jet journey at 0.8 of its real rate, jet airborne on frame 0. The lens pulls
// straight out of the right engine's intake (film-only spinning fan) to the nacelle, wing and whole jet while Home falls
// away behind it, and the jet climbs into the journey's haze. Daylight. Camera table: film/lib/korea-day-paths.mjs.
import { enter } from "../lib/korea-day.mjs";
import { j1 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j1",
  frames: 168,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j1.table, p: j1.p, intake: j1.intake });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    await page.evaluate(() => { window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = __kdT.p[0]; }, 100); });
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(15);
    __kd.hide("player-location-arrow");
    await __kd.veil(0);
    await __kd.fan(__kdT.intake);
    __kd.fanAt(__kdT.p[0], 0);
    __film.cam = __kdT.t[0];
    for (let i = 0; i < 6; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); }
  },
  frame: function (t) {
    const i = Math.round(t * 60);
    __qa.journey.seek = __kdT.p[i] - 1 / 30 / 18; // the ride draws the jet one step behind the seek
    __kd.veilValue = __kdT.t[i].veil;
    __kd.hide("player-location-arrow");
    __kd.fanAt(__kdT.p[i], i * 0.83);
    __film.cam = __kdT.t[i];
  },
};
