// j6: the Han River night cruise through the lantern field (hanRiver.ts beat "lanterns", path 0.52 to 0.74).
// The ferry is boarded for real at the pier (walk-up key), then __qa.cruise.seek puts the ride at the lanterns.
// Camera: the site's own cruise camera (cruiseFilm.ts), unless a/b are set.
import { koreaNight } from "./_korea_night.mjs";
// Seconds into the cruise; the lantern beat runs from about 46 s to 69 s.
const U0 = Number(process.env.J6_U ?? 55);
export default koreaNight({
  id: "j6",
  frames: 223,
  a: null,
  b: null,
  hour: null, // the cruise holds its own night
  async prep(page) {
    await page.evaluate(() => { __qa.game.setState({ panel: "none" }); __film.teleport(20, 45.3); });
    await page.waitForFunction(() => __qa.ferry().boardingLeft > 6, null, { timeout: 200000, polling: 250 });
    await page.evaluate(() => { __qa.game.setState({ panel: "none" }); __film.teleport(20, 45.3); window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true, cancelable: true })); });
    await page.waitForTimeout(1500);
    if (!(await page.evaluate((u) => __qa.cruise.seek(u, true), U0))) throw new Error("j6: not aboard the ferry");
    await page.waitForTimeout(3000);
    console.log("j6 state", JSON.stringify(await page.evaluate(() => [__qa.cruise.state(), __qa.cruise.cam(), __film.G().panel])));
  },
  tick: new Function("t", "f", `if (f === -1) __qa.cruise.seek(${U0}, false);`),
});
