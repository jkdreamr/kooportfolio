// j1 (223 f): the real Home -> Korea jet journey, played at its real speed. Already rolling on frame 0,
// wheels leave the runway at frame ~51, the island drops away under the wing as the jet banks out.
// The camera flies in formation off the jet's left side, derived from the site's own flight path (film/lib/korea-day.js).
import { enter } from "../lib/korea-day.mjs";
export default {
  id: "j1",
  frames: 223,
  async setup(page) {
    await enter(page);
    await page.evaluate(() => { __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Hold the ride at the start of the shot while assets settle in real time.
    await page.evaluate(() => { window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = 0.1; }, 100); });
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    // The journey glides the sky hour toward Seoul's; hold the late-afternoon light for the whole shot.
    Object.defineProperty(__qa.daylightClock, "hour", { get: () => 17, set() {}, configurable: true });
    __kd.hide("player-location-arrow");
    // Draw a few frames at the opening pose so frame 0 is a finished picture.
    const j = __kd.jetPose(0.1);
    __film.cam = { pos: [j.x + 11, j.y + 0.25, j.z + 5], target: [j.x, j.y + 0.8, j.z + 2], fov: 38, near: 0.5 };
    for (let i = 0; i < 6; i++) { __qa.journey.seek = 0.1; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const { jetPose, smooth, mix } = __kd, P0 = 0.1, RIDE = 18;
    const p = P0 + t / RIDE;
    __qa.journey.seek = p - 1 / fps / RIDE; // the ride advances one frame after the seek
    __kd.hide("player-location-arrow");
    const j = jetPose(p), fw = [Math.sin(j.heading), Math.cos(j.heading)], rt = [-fw[1], fw[0]];
    const w = smooth(t / 3.85);
    const back = mix(-5, 3, w), up = mix(0.25, 5.5, w), side = mix(-11, -16, w), lookUp = mix(0.8, -3.2, w), lookF = mix(2, 0, w);
    __film.cam = {
      pos: [j.x - fw[0] * back + rt[0] * side, j.y + up, j.z - fw[1] * back + rt[1] * side],
      target: [j.x + fw[0] * lookF, j.y + lookUp, j.z + fw[1] * lookF],
      fov: mix(38, 42, w), near: 0.5,
    };
  },
};
