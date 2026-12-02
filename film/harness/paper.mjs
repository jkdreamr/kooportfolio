// Paper (page <-> world) capture support: opens the portfolio route "/" with the
// same virtual clock as render.mjs, warms the world so the tear is the physical
// one, and leaves the page ready to be driven frame by frame.
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function chromePath() {
  if (process.env.FILM_CHROME) return process.env.FILM_CHROME;
  const root = "/opt/.devin/chrome/chrome";
  return fs.readdirSync(root).map((d) => `${root}/${d}/chrome-linux64/chrome`).find((p) => fs.existsSync(p));
}

/** CSS viewport is always cssW x cssH; the canvas is cssW*dsf x cssH*dsf. */
export async function openPaper({ url = "http://localhost:5199", cssW = 1280, cssH = 720, dsf = 1, tier = "high", log = () => {} } = {}) {
  const browser = await chromium.launch({
    executablePath: chromePath(),
    headless: true,
    args: ["--headless=new", "--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
  });
  const page = await browser.newPage({ viewport: { width: cssW, height: cssH }, deviceScaleFactor: dsf });
  page.on("pageerror", (e) => log("[pageerror] " + e.message));
  page.on("console", (m) => { if (m.type() === "error") log("[console] " + m.text().slice(0, 300)); });
  await page.addInitScript({ path: path.join(here, "clock.js") });
  await page.addInitScript({ path: path.join(here, "runtime.js") });
  await page.addInitScript({ path: path.join(here, "paper-runtime.js") });
  await page.goto(`${url}/?tier=${tier}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__qa?.peephole, null, { timeout: 600000 });
  await page.evaluate(() => window.__qa.peephole.preload());
  await page.waitForFunction(() => window.__qa.peephole.armedFlag && window.__qa.gl && window.__qa.scene && window.__qa.game, null, { timeout: 900000 });
  // The stage canvas fades in over half a second of rendered frames; a rip waits for it.
  await page.waitForFunction(() => { const el = document.querySelector(".stage-canvas"); return !el || Number(el.style.opacity) >= 0.999; }, null, { timeout: 120000 }).catch(() => log("[paper] stage fade did not finish"));
  await page.evaluate(() => document.fonts.ready);
  return { browser, page };
}
