// j5: straight down the platform stair as the Line 5 train pulls in beside it, then one right arc
// in through a door as it opens. [Giga Berlin 43-45]
import { koreaFlight } from "./_korea_night.mjs";

const PHASE0 = Number(process.env.J5_PHASE ?? 2.6); // train's phase at frame 0: it stops and the doors start at 5.0, open at 5.8
export default koreaFlight({
  id: "j5",
  frames: 223,
  points: [[3.3, 4.75, 3.2], [3.3, 1.55, -5.2], [3.3, 1.5, -10.05], [7.0, 1.4, -12.6]],
  flight: { fov: 70, ahead: 3, posSmooth: 0.14, dirSmooth: 0.62 },
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: new Function("t", "f", `if (f === -1) { __qa.subway.goto(-6, 13); __qa.subway.phase(${PHASE0}); }`),
});
