// Ring join: along the Line 5 track bed, past the platform screen doors, straight into the tunnel mouth until
// its black fills the lens. Constant speed, mouth centre at the frame centre. No train (mid-timetable).
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable } from "./_rings.mjs";
import { dress } from "./j5.mjs";

export const MOUTH = [6.7, 0.9, -23.42];
export default koreaFlight({
  id: "ring_tunnel",
  frames: 56,
  table: ringTable("ring_tunnel", [6.7, 0.9, -8], [6.7, 0.9, -23.0], [6.7, 0.9, -60]),
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: dress(25),
});
