// Scout helper: keeps one frozen film page open so stills can be taken interactively.
//   node film/scout/repl-server.mjs [--w 960 --h 540 --port 9333]   (stays running)
//   node film/scout/repl.mjs <file.js | -e "js"> [--shot name] [--port 9333]
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "../harness");
const argv = process.argv.slice(2), opt = { w: 960, h: 540, port: 9333, url: "http://localhost:5199" };
for (let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, "")] = isNaN(+argv[i + 1]) ? argv[i + 1] : +argv[i + 1];
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", `--remote-debugging-port=${opt.port}`, "--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--force-device-scale-factor=1"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.addInitScript({ path: path.join(here, "clock.js") });
await page.addInitScript({ path: path.join(here, "runtime.js") });
await page.goto(`${opt.url}/play?tier=high`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
await page.waitForTimeout(6000);
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
console.log("ready");
await new Promise(() => {});
