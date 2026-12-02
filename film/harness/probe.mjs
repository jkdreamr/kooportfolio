import { chromium } from "playwright-core";
import fs from "node:fs";
const W = +process.argv[2] || 1920, H = +process.argv[3] || 1080;
const exe = fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-frame-rate-limit", "--hide-scrollbars"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.addInitScript({ path: new URL("./clock.js", import.meta.url).pathname });
const t0 = Date.now();
await page.goto("http://localhost:5199/play", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa && window.__qa.gl && window.__qa.scene, null, { timeout: 600000 });
console.log("world ready s", (Date.now() - t0) / 1000);
await page.waitForTimeout(15000);
console.log(await page.evaluate(() => ({ keys: Object.keys(window.__qa), canvas: [__qa.gl.domElement.width, __qa.gl.domElement.height], dpr: __qa.gl.getPixelRatio(), scene: __qa.game.getState().scene, world: __qa.game.getState().world, cam: __qa.camera.position.toArray(), type: __qa.camera.type, calls: __qa.gl.info.render.calls, tris: __qa.gl.info.render.triangles })));
await page.evaluate(() => __film.freeze());
const times = [];
for (let i = 0; i < 8; i++) {
  const s = Date.now();
  const n = await page.evaluate(() => { const n = __film.step(1000 / 60); __qa.gl.getContext().finish(); return n; });
  const mid = Date.now();
  const buf = await page.screenshot({ type: "png" });
  times.push([n, mid - s, Date.now() - mid]);
  if (i === 7) fs.writeFileSync(`/home/ubuntu/film-prod/probe_${W}.png`, buf);
}
console.log("frames [rafs, renderMs, shotMs]", JSON.stringify(times));
await browser.close();
