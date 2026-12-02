// j1 (223 f): the real Home -> Korea jet journey at about its real speed, first half of ONE unbroken move that j2 finishes.
// The camera flies the jet's own track just behind and above it, already rolling on frame 0, the lens holding the jet at one
// fixed place in frame: lift-off, the trestle and the island edge pass under, round the jet's one left veer. The journey's
// fog veil starts closing as the island edge passes (f118, driven film-side: the site only veils later in the ride). Wing dome wipe (launch-films
// device 8): in the last 14 frames the camera closes on the right wing until it fills the lens; j2 begins under it.
// Level horizon. Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()).
import { enter } from "../lib/korea-day.mjs";
import { j1 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j1",
  frames: 223,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j1.table, p: j1.p, intake: j1.intake });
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
    await __kd.veil(0);
    await __kd.fan(__kdT.intake);
    __kd.fanAt(__kdT.p[0], 0);
    __film.cam = __kdT.t[0];
    for (let i = 0; i < 6; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const i = Math.round(t * 60);
    __qa.journey.seek = __kdT.p[i] - 1 / 30 / 18; // fixed lead, the same at every render fps, so the jet sits where the 30 fps preview had it
    __kd.veilValue = __kdT.t[i].veil;
    __kd.hide("player-location-arrow");
    __kd.fanAt(__kdT.p[i], i * 0.83);
    __film.cam = __kdT.t[i];
  },
};
