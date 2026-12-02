// j1 (223 f): the real Home -> Korea jet journey, first half of ONE unbroken move that j2 finishes. The camera starts on the
// runway line behind the centred jet, already rolling; the jet lifts, the trestle and island edge pass under, and the camera
// follows it out on one left arc while the jet climbs away into the journey's own fog veil. The last frames are full veil,
// which is where the site swaps the world; j2 opens inside the same veil. Level horizon, lens along travel, constant speed.
// Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()).
import { enter } from "../lib/korea-day.mjs";
import { j1 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j1",
  frames: 223,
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
    // Hold Korea's dusk for the whole move so the light does not change through the veil.
    Object.defineProperty(__qa.daylightClock, "hour", { get: () => 18.6, set() {}, configurable: true });
    __kd.hide("player-location-arrow");
    __film.cam = __kdT.t[0];
    for (let i = 0; i < 6; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const i = Math.round(t * 60);
    __qa.journey.seek = __kdT.p[Math.max(0, i - Math.round(60 / fps))]; // the ride advances one frame after the seek
    __kd.hide("player-location-arrow");
    __film.cam = __kdT.t[i];
  },
};
