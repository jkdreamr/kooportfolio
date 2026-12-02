// Scout daemon: one long-lived browser, driven over HTTP so scouting does not pay world start-up per still.
//   node film/harness/scoutd.mjs --port 5301 [--w 960 --h 540]
//   curl -s localhost:5301 -d '{"eval":"__film.G().scene"}'
//   curl -s localhost:5301 -d '{"cam":{"pos":[..],"target":[..],"fov":35},"run":2,"shot":"name"}'
// Body keys (applied in this order): eval, wait (ms real time), cam, run (world frames), shot (PNG name in --out).
import { chromium } from "playwright-core";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = { w: 960, h: 540, port: 5301, url: "http://localhost:5199", out: "film/out/stills", tier: "high", route: "/play" };
for (let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, "")] = isNaN(+argv[i + 1]) ? argv[i + 1] : +argv[i + 1];
fs.mkdirSync(opt.out, { recursive: true });
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.addInitScript({ path: path.join(here, "clock.js") });
await page.addInitScript({ path: path.join(here, "runtime.js") });
await page.goto(`${opt.url}${opt.route}?tier=${opt.tier}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
await page.waitForTimeout(6000);
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
let chain = Promise.resolve();
async function handle(s) {
  const out = {};
  if (s.eval) out.eval = await page.evaluate(s.eval);
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.cam !== undefined) await page.evaluate((c) => { __film.cam = c; }, s.cam);
  if (s.run) await page.evaluate((n) => __film.run(n), s.run);
  if (s.shot) {
    const b64 = await page.evaluate(() => { __film.frame(0, 0, 1000 / 30); return __film.grab(); });
    fs.writeFileSync(path.join(opt.out, s.shot + ".png"), Buffer.from(b64, "base64"));
    out.shot = s.shot;
  }
  return out;
}
http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    chain = chain.then(async () => {
      try { res.end(JSON.stringify(await handle(JSON.parse(body))) + "\n"); } catch (e) { res.end(JSON.stringify({ error: String(e) }) + "\n"); }
    });
  });
}).listen(opt.port, () => console.log("scoutd ready", opt.port));
