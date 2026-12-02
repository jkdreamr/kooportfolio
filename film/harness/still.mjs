// Scout tool: one browser, many stills. node film/harness/still.mjs <plan.mjs> [--w 960 --h 540 --out dir]
// plan.mjs default-exports an array of steps, run in order in one page:
//   { eval: "js run in the page (window.__film helpers available)" }  |  { run: frames }  |  { wait: ms real time }
//   { shot: "name", cam: { pos, target, fov, roll }, run?: frames before capture, ui?: true to keep the site UI }
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = { w: 960, h: 540, url: "http://localhost:5199", out: "film/out/stills", tier: "high", route: "/play" };
const planFile = argv.shift();
for (let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, "")] = isNaN(+argv[i + 1]) ? argv[i + 1] : +argv[i + 1];
const plan = (await import(pathToFileURL(path.resolve(planFile)))).default;
fs.mkdirSync(opt.out, { recursive: true });
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.addInitScript({ path: path.join(here, "clock.js") });
await page.addInitScript({ path: path.join(here, "runtime.js") });
await page.goto(`${opt.url}${opt.route}?tier=${opt.tier}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
await page.waitForFunction(() => { let el = window.__qa.gl.domElement; while (el && el !== document.body) { if (el.style.opacity !== "" && parseFloat(el.style.opacity) < 0.999) return false; el = el.parentElement; } return true; }, null, { timeout: 300000 });
await page.waitForTimeout(4000);
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
for (const s of plan) {
  if (s.eval) console.log("eval ->", JSON.stringify(await page.evaluate(s.eval)));
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.cam !== undefined) await page.evaluate((c) => { __film.cam = c; }, s.cam);
  if (s.run) await page.evaluate((n) => __film.run(n), s.run);
  if (s.shot) {
    await page.evaluate((ui) => { ui ? __film.showUi() : __film.hideUi(); __film.frame(0, 0, 1000 / 30); }, !!s.ui);
    const t0 = Date.now(); await page.screenshot({ path: path.join(opt.out, s.shot + ".png"), type: "png", timeout: 300000 }); console.log("ms", Date.now() - t0);
    console.log("shot", s.shot);
  }
}
await browser.close();
