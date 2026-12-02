// j5: Line 5, Plaza station. The train runs in behind the platform screen doors, stops, and the doors open.
// subway.ts: 5 s approach, 0.8 s doors. The cycle is set to phase 1.85 s before the warm-up (0.75 s), so frame 0
// is at 2.6 s: the train stops 2.4 s into the shot and the doors are fully open at 3.2 s of 3.72 s.
import { koreaNight } from "./_korea_night.mjs";
export default koreaNight({
  id: "j5",
  frames: 223,
  a: { pos: [1.6, 1.5, -8.6], target: [5.6, 1.2, -11.6], fov: 50 },
  b: { pos: [2.6, 1.45, -9.6], target: [5.8, 1.2, -11.5], fov: 50 },
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: function (t, f) { if (f === -1) { __qa.subway.goto(-4, -6); __qa.subway.phase(1.85); } },
});
