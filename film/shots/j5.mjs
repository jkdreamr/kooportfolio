// j5: down the platform stair as the Line 5 train pulls in beside it, along the screen doors,
// and in through a door as it opens. [Giga Berlin 43-45]
import { koreaFlight } from "./_korea_night.mjs";

const PHASE0 = Number(process.env.J5_PHASE ?? 1.6); // set 0.75 s (the warm-up) before frame 0. train's phase at frame 0: it stops and the doors start at 5.0, open at 5.8
export default koreaFlight({
  id: "j5",
  frames: 223,
  points: [
    { p: [3.3, 4.75, 3.2], t: 0 }, { p: [3.3, 3.1, -1.6], t: 0.75 }, { p: [3.5, 1.65, -5.2], t: 1.4 }, { p: [4.1, 1.5, -8.6], t: 2.3 },
    { p: [4.45, 1.45, -10.6], t: 3.0 }, { p: [5.2, 1.42, -11.3], t: 3.4 }, { p: [6.5, 1.4, -11.45], t: 3.72 }, { p: [7.1, 1.4, -11.5] },
  ],
  flight: { ahead: 2.2, fov: 70, bank: 0.05 },
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: new Function("t", "f", `if (f === -1) { __qa.subway.goto(-6, 13); __qa.subway.phase(${PHASE0}); }`),
});
