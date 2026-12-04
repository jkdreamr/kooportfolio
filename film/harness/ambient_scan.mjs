// Finds the value of an ambient clock (SCAN_CLOCK=wild|env|life, see pageSetup in film/shots/_stanford.mjs) that an
// approved frame was rendered at, so a re-render can pin it. The other clocks stay at their pinned values (FILM_AMBIENT overrides).
//   FILM_GL=gpu node film/harness/ambient_scan.mjs <shot.mjs> <pass frame at 30 fps> <reference 960x540 png> [from to step] [x0 y0 x1 y1]
// Steps the shot to the frame, then redraws that one frame for every candidate clock value and prints the mean absolute
// difference to the reference inside the box (default whole frame), best first.
import { chromium } from "playwright-core"; import fs from "node:fs"; import path from "node:path"; import { pathToFileURL, fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const [shotFile, F, ref, from = 0, to = 300, step = 0.25, x0 = 0, y0 = 0, x1 = 960, y1 = 540] = process.argv.slice(2).map((v, i) => (i === 0 || i === 2 ? v : +v));
const shot = (await import(pathToFileURL(path.resolve(shotFile)))).default, fps = 30;
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--force-device-scale-factor=1"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }); page.on("console", (m) => console.log("[page]", m.text()));
await page.addInitScript({ path: path.join(here, "clock.js") }); await page.addInitScript({ path: path.join(here, "runtime.js") });
await page.addInitScript(`window.__film.rafMs = 500`);
await page.goto("http://localhost:5199/play?tier=high", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
await shot.setup(page, {});
await page.waitForTimeout(6000);
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
await page.evaluate((id) => { __film.shotId = id; }, shot.id); await page.evaluate(`(${shot.pageSetup.toString()})()`); await page.evaluate(`window.__film.shotFrame = (${shot.frame.toString()})`);
const out = await page.evaluate(async ([F, fps, b64, from, to, step, box, which]) => {
  const mods = { wild: ["/src/game/core/wildlife.ts", (m) => [m.wildlifeClock, "seconds"]], env: ["/src/game/world/env/uniforms.ts", (m) => [m.envUniforms.uEnvTime, "value"]], life: ["/src/game/core/life.ts", (m) => [m.lifeSignals, "clock"]] };
  const [o, key] = mods[which][1](await import(mods[which][0])); window.__amb = window.__amb.filter((c) => c.o !== o); const mine = { o, k: key, s0: 0 }; window.__amb.push(mine);
  for (let f = Math.max(0, F - 30); f < F; f++) { __film.shotFrame(f / fps, f, fps); __film.frame(f / fps, f, 1000 / fps); }
  const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
  const c = document.createElement("canvas"); c.width = 960; c.height = 540; const g = c.getContext("2d"); g.drawImage(img, 0, 0); const R = g.getImageData(0, 0, 960, 540).data;
  const res = [], [x0, y0, x1, y1] = box;
  for (let S = from; S <= to; S += step) {
    mine.s0 = S - F / fps; __film.shotFrame(F / fps, F, fps); __film.frame(F / fps, F, 1);
    const im = new Image(); im.src = "data:image/png;base64," + (await __film.grab()); await im.decode(); g.drawImage(im, 0, 0); const B = g.getImageData(0, 0, 960, 540).data;
    let d = 0, n = 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const b = (y * 960 + x) * 4; d += Math.abs(B[b] - R[b]) + Math.abs(B[b + 1] - R[b + 1]) + Math.abs(B[b + 2] - R[b + 2]); n += 3; }
    res.push([+S.toFixed(3), +(d / n).toFixed(3)]);
  }
  return res;
}, [F, fps, fs.readFileSync(ref).toString("base64"), from, to, step, [x0, y0, x1, y1], process.env.SCAN_CLOCK ?? "wild"]);
await browser.close();
const all = out.map((r) => r[1]).sort((a, b) => a - b);
console.log("median", all[all.length >> 1], "best:", JSON.stringify(out.slice().sort((a, b) => a[1] - b[1]).slice(0, 12)));
if (process.env.SCAN_DUMP) fs.writeFileSync(process.env.SCAN_DUMP, JSON.stringify(out));
