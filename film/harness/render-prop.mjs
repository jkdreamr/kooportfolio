// Offline renderer for film-only props (film/props/<prop>.html on the dev server): one PNG per frame, deterministic.
// Usage: node film/harness/render-prop.mjs film/shots/ring1.mjs [--export ringOut] --page still.png --plates dir
//          [--pfrom 0] [--w 960 --h 540 --fps 30] [--out dir] [--from 0 --to n --step 1]
// The shot gives a 60 fps camera table (checked by steady.check when the module loads), open(f) and plate(f).
// Plate frames are numbered at the output fps; a plate index outside the directory holds its first or last frame.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = { w: 960, h: 540, fps: 30, url: "http://localhost:5199", export: "default", pfrom: 0 };
for (let i = 1; i < args.length; i += 2) { const k = args[i].replace(/^--/, ""); opt[k] = isNaN(+args[i + 1]) ? args[i + 1] : +args[i + 1]; }
const shot = (await import(pathToFileURL(path.resolve(args[0]))))[opt.export];
const out = opt.out ?? path.join(here, "..", "out", `${shot.id}_${opt.w}x${opt.h}_${opt.fps}`);
fs.mkdirSync(out, { recursive: true });
const plates = fs.readdirSync(opt.plates).filter((f) => /^f\d+\.png$/.test(f)).sort();
const chromeDir = "/opt/.devin/chrome/chrome", exe = process.env.CHROME ?? path.join(chromeDir, fs.readdirSync(chromeDir)[0], "chrome-linux64", "chrome");
const browser = await chromium.launch({ executablePath: exe, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.route("**/__media/**", (r) => { const u = new URL(r.request().url()).pathname.split("/__media/")[1]; r.fulfill({ path: u.startsWith("page") ? path.resolve(opt.page) : path.join(opt.plates, u.split("/")[1]), contentType: "image/png" }); });
await page.goto(`${opt.url}/film/props/${shot.prop}.html`);
await page.waitForFunction("window.__ring");
console.log("ring", JSON.stringify(await page.evaluate((o) => __ring.init(o), { w: opt.w, h: opt.h, page: "/__media/page", seed: shot.seed, petals: shot.petals, depth: shot.depth, fov: shot.fov })));
const total = Math.round((shot.frames * opt.fps) / 60);
for (let i = opt.from ?? 0; i < Math.min(total, opt.to ?? total); i += opt.step ?? 1) {
  const f = Math.round((i * 60) / opt.fps), p = plates[Math.max(0, Math.min(plates.length - 1, opt.pfrom + Math.round((shot.plate(f) * opt.fps) / 60)))];
  const b64 = await page.evaluate((a) => __ring.frame(a), { cam: shot.table[f], open: shot.open(f), grow: shot.grow(f), shift: shot.shift ? shot.shift(f) : [0, 0], scraps: shot.scraps ? shot.scraps(f) : [], zoom: shot.zoom ? shot.zoom(f) : 0, plate: `/__media/plate/${p}` });
  fs.writeFileSync(path.join(out, `f${String(i).padStart(6, "0")}.png`), Buffer.from(b64, "base64"));
}
await browser.close();
console.log("done", out, total, "frames");
