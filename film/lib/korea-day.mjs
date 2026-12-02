// Node-side setup shared by the korea-day shots (j1..j3).
import path from "node:path";
import { fileURLToPath } from "node:url";
export const pageLib = path.join(path.dirname(fileURLToPath(import.meta.url)), "korea-day.js");

/** Dismiss the welcome modal and load the page-side helpers (window.__kd). */
export async function enter(page) {
  await page.waitForTimeout(4000);
  await page.addScriptTag({ path: pageLib });
  await page.evaluate(() => { __qa.game.setState({ panel: "none" }); });
  await page.waitForTimeout(1500);
}

/** Switch to the Korea island and let it mount and compile in real time. */
export async function enterKorea(page) {
  await enter(page);
  await page.evaluate(() => { __qa.useTimeOfDay.getState().setMode("sunset"); __film.world("korea"); });
  await page.waitForFunction(() => window.__film.G().world === "korea", null, { timeout: 600000 });
  await page.waitForTimeout(10000);
}
