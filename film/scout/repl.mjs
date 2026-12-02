// Scout server: one warm browser, driven over HTTP so camera ideas can be tried in seconds.
//   node film/scout/repl.mjs [--w 960 --h 540 --port 5311]
//   curl -s localhost:5311 --data-binary 'JS run in the page; value of the last expression is returned as JSON'
//   curl -s 'localhost:5311/shot?name=x&run=2' --data-binary '{"pos":[..],"target":[..],"fov":40}'  -> film/out/stills/repl/x.png
//   curl -s 'localhost:5311/wait?ms=3000'   (real time, for lazy chunks and React effects)
import { chromium } from "playwright-core";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), harness = path.join(here, "../harness");
const argv = process.argv.slice(2), opt = { w: 960, h: 540, url: "http://localhost:5199", out: "film/out/stills/repl", port: 5311 };
for (let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, "")] = isNaN(+argv[i + 1]) ? argv[i + 1] : +argv[i + 1];
fs.mkdirSync(opt.out, { recursive: true });
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", ...(process.env.FILM_GL === "swiftshader" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--use-angle=gl-egl"]), "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--force-device-scale-factor=1"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.addInitScript({ path: path.join(harness, "clock.js") });
await page.addInitScript({ path: path.join(harness, "runtime.js") });
await page.goto(`${opt.url}/play?tier=high`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
await page.waitForTimeout(6000);
await page.addScriptTag({ path: path.join(here, "../lib/korea-day.js") });
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
const body = (req) => new Promise((res) => { let s = ""; req.on("data", (d) => (s += d)); req.on("end", () => res(s)); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), text = await body(req);
  try {
    if (u.pathname === "/wait") { await page.waitForTimeout(+u.searchParams.get("ms")); return res.end("ok\n"); }
    if (u.pathname === "/shot") {
      const cam = text ? JSON.parse(text) : undefined, run = +(u.searchParams.get("run") ?? 0), name = u.searchParams.get("name");
      const b64 = await page.evaluate(([cam, run]) => { if (cam !== undefined) __film.cam = cam; if (run) __film.run(run); __film.frame(0, 0, 1000 / 30); return __film.grab(); }, [cam, run]);
      fs.writeFileSync(path.join(opt.out, name + ".png"), Buffer.from(b64, "base64"));
      return res.end(name + "\n");
    }
    res.end(JSON.stringify(await page.evaluate(text)) + "\n");
  } catch (e) { res.end("ERR " + e.message + "\n"); }
}).listen(opt.port, () => console.log("ready", opt.port));
