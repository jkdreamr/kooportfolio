// j1 (223 f): the real Home -> Korea jet journey, played at its real speed. Already rolling on frame 0,
// the field, trestle and island edge pass under the centred jet, which flies on toward Korea.
// The camera rides above the jet's tail looking forward, placed from the site's own flight path (film/lib/korea-day.js).
import { enter } from "../lib/korea-day.mjs";
export default {
  id: "j1",
  frames: 223,
  async setup(page) {
    await enter(page);
    await page.evaluate(() => { __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Hold the ride at the start of the shot while assets settle in real time.
    await page.evaluate(() => { window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = 0.08; }, 100); });
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    // The journey glides the sky hour toward Seoul's; hold j2's dusk for the whole shot so the cut into Korea keeps its light.
    Object.defineProperty(__qa.daylightClock, "hour", { get: () => 18.6, set() {}, configurable: true });
    __kd.hide("player-location-arrow");
    // Draw a few frames at the opening pose so frame 0 is a finished picture.
    __film.cam = __kd.jetCam(0.08, [-6, 5, 0], [5, -1.5, 0], { fov: 62, near: 0.05 });
    for (let i = 0; i < 6; i++) { __qa.journey.seek = 0.08; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const { smooth, mix } = __kd, P0 = 0.08, RIDE = 18;
    const p = P0 + t / RIDE;
    __qa.journey.seek = p - 1 / fps / RIDE; // the ride advances one frame after the seek
    __kd.hide("player-location-arrow");
    // Bolted to the jet, above and behind the tail on its centreline, looking forward and down over it: the jet stays
    // centred, the field rushes under it, the trestle and island edge pass beneath, and it flies on into the dusk (j2 picks up the same heading).
    const w = smooth(t / 3.72);
    __film.cam = __kd.jetCam(p, [mix(-6, -7, w), mix(5, 4.2, w), 0], [mix(5, 6, w), mix(-1.5, -0.8, w), 0], { fov: 62, near: 0.05 });
  },
};
