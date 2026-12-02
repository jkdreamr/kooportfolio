// j2 (223 f): second half of the unbroken move begun in j1. Opens inside the journey's fog veil (the real ride, sought past
// its world swap), the veil clears on Korea, and the camera comes round on ONE right-hand arc: the island and the jet on its
// final below, in over the rim and the airport, down onto the Han and flat along the water past the ferry, through the
// fountain and under the bridge. Level horizon, lens along travel, constant speed (48 units/s).
// Reference: Flight Simulator inside/outside pair (refs-game-trailers section 10).
// Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()). Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j2",
  frames: 223,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j2.table, p: j2.p });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Run the ride into the veil and hold just past the swap until Korea has mounted and compiled behind it.
    await page.evaluate(() => { let p = 0.3; window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = p = Math.min(__kdT.p[0], p + 0.01); }, 100); });
    await page.waitForFunction(() => window.__film.G().world === "korea" && window.__qa.journey?.phase === "ride", null, { timeout: 900000 });
    await page.waitForTimeout(20000);
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    Object.defineProperty(__qa.daylightClock, "hour", { get: () => 18.6, set() {}, configurable: true });
    __kd.hide("player-location-arrow");
    // Draw the whole island once from the air so nothing compiles mid-shot, then settle on frame 0.
    for (const k of [60, 120, 180, 222, 0]) { __film.cam = __kdT.t[k]; for (let i = 0; i < 3; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); } }
  },
  frame: function (t, f, fps) {
    const i = Math.round(t * 60);
    __qa.journey.seek = __kdT.p[Math.max(0, i - Math.round(60 / fps))];
    __kd.hide("player-location-arrow");
    __film.cam = __kdT.t[i];
  },
};
