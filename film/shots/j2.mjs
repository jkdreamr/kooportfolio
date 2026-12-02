// j2 (223 f): second half of the unbroken move begun in j1, on ONE straight line at constant speed (26 units/s). Opens inside
// the journey's fog veil just off the Korea rim; the veil clears in the first beat (driven film-side) on the lip of the Han
// waterfall, then through the lantern gate and the canal under the footbridge, flat along the river past the ferry, through
// the fountain and under the bridge, out into the fountain beyond. The real ride is on its final approach meanwhile.
// Reference: Flight Simulator inside/outside pair (refs-game-trailers section 10).
// Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()). Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j2",
  frames: 223,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j2.table, p: j2.p, cover: j2.cover });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Run the ride into the veil and hold just past the swap until Korea has mounted and compiled behind it.
    await page.evaluate(() => { let p = 0.3; window.__kdP0 = 0.56; window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = p = Math.min(window.__kdP0, p + 0.01); }, 100); });
    await page.waitForFunction(() => window.__film.G().world === "korea" && window.__qa.journey?.phase === "ride", null, { timeout: 900000 });
    await page.evaluate(() => { window.__kdP0 = __kdT.p[0]; });
    await page.waitForTimeout(20000);
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    Object.defineProperty(__qa.daylightClock, "hour", { get: () => 18.6, set() {}, configurable: true });
    __kd.hide("player-location-arrow");
    await __kd.veil(0);
    await __kd.cover(__kdT.cover.box);
    // Draw the whole island once from the air so nothing compiles mid-shot, then settle on frame 0.
    for (const k of [60, 120, 180, 222, 0]) { __film.cam = __kdT.t[k]; __kd.veilValue = k ? 0 : 1; for (let i = 0; i < 3; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); } }
  },
  frame: function (t, f, fps) {
    const i = Math.round(t * 60);
    // Hold the ride just short of its end: the site's disembark step throws at some 60 fps time steps (boarding curve read past its end).
    __qa.journey.seek = Math.min(0.999, __kdT.p[i]) - 1 / 30 / 18;
    __kd.veilValue = __kdT.t[i].veil;
    __kd.coverSet(__kdT.t[i].cover);
    __kd.hide("player-location-arrow");
    __film.cam = __kdT.t[i];
  },
};
