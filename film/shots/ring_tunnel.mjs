// Ring join: from inside the Line 5 car (where j5 ends), straight down the aisle, out through the round window in
// the car's end wall and along the track into the tunnel mouth until its black fills the lens. One straight
// line, window and mouth on the lens axis, starts at j5's speed and only accelerates. Train docked, doors open.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable } from "./_rings.mjs";
import j5, { dress, MOUTH, WINDOW } from "./j5.mjs";

const FRAMES = 96, Z0 = j5.table[200].pos[2], Z1 = MOUTH[2] + 0.35, K = (j5.table.speed * ((FRAMES - 1) / 60)) / (Z0 - Z1);
export default koreaFlight({
  id: "ring_tunnel",
  frames: FRAMES,
  table: ringTable("ring_tunnel", [...WINDOW, Z0], [...WINDOW, Z1], [...WINDOW, -60], { frames: FRAMES, fov: 70, along: (u) => K * u + (1 - K) * u * u }),
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: dress(null),
});
