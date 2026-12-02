// Offline renderer for the paper (page <-> world) shots. Same virtual clock and the
// same canvas grab as render.mjs, but on the portfolio route "/", with the page kept
// on screen as the app's own WebGL paper sheet (see paper-runtime.js).
// Usage: node film/harness/render-paper.mjs film/shots/o1.mjs --w 960 --h 540 --fps 30 [--extra 8] [--out dir]
// Shot module (kind "paper"): { id, frames (at 60 fps), view0, minView, hour, cam, reverse?,
//   frame(t, f, fps) -> time scale for this frame (page side; drives __paper / __qa.peephole) }.
// The CSS viewport is always 1280x720 so the page lays out identically at every output size;
// the output size comes from the device scale factor.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { openPaper } from "./paper.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), shotFile = args[0];
const opt = { w: 960, h: 540, fps: 30, extra: 0, url: "http://localhost:5199", tier: "high", preroll: 45 };
for (let i = 1; i < args.length; i += 2) { const k = args[i].replace(/^--/, ""); opt[k] = isNaN(+args[i + 1]) ? args[i + 1] : +args[i + 1]; }
const shot = (await import(pathToFileURL(path.resolve(shotFile)))).default;
const CSS_W = 1280, CSS_H = 720, dsf = opt.w / CSS_W;
if (Math.abs(opt.h - CSS_H * dsf) > 0.5) throw new Error("paper shots are 16:9 only");
const n60 = shot.frames + opt.extra, total = Math.round((n60 * opt.fps) / 60);
const out = opt.out ?? path.join(here, "..", "out", `${shot.id}_${opt.w}x${opt.h}_${opt.fps}`);
fs.mkdirSync(out, { recursive: true });
const { browser, page } = await openPaper({ url: opt.url, cssW: CSS_W, cssH: CSS_H, dsf, tier: opt.tier, log: console.log });
await page.waitForTimeout(3000);
await page.evaluate(() => { __film.install(); __film.freeze(); });
await page.evaluate(([r, real]) => __paper.arm(r, real), [dsf, !!shot.real]);
const rdpr = Math.max(2, Math.min(opt.maxdpr ?? 12, Math.ceil(opt.w / (shot.minView ?? CSS_W))));
console.log("raster", JSON.stringify(await page.evaluate((d) => __paper.sharpen(d), rdpr)), "dpr", rdpr);
// shot.real: the site's own framing, world camera and scissor are left alone (the film shows what a visitor gets)
if (!shot.real) await page.evaluate(([v, hour, cam]) => { __paper.use(v); if (hour != null) __film.hour(hour); __film.cam = cam; }, [shot.view0, shot.hour ?? null, shot.cam]);
else if (shot.hour != null) await page.evaluate((h) => __film.hour(h), shot.hour);
if (!shot.cam && !shot.real) throw new Error("paper shots need a world camera (cam)");
if (shot.lib) await page.evaluate(`(${shot.lib.toString()})()`);
if (shot.pageSetup) await page.evaluate(`(${shot.pageSetup.toString()})()`);
await page.evaluate(`window.__film.shotFrame = (${shot.frame.toString()}); window.__film.shotMeta = ${shot.meta ? `(${shot.meta.toString()})` : "null"}`);
const dt = 1000 / opt.fps;
// Pre-roll at rest: the stage switches from on-demand to continuous drawing; first frames can be empty.
await page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) { __paper.pre(); __film.frame(0, 0, dt); } }, [opt.preroll, dt]);
console.log("state", JSON.stringify(await page.evaluate(() => ({ canvas: [__qa.gl.domElement.width, __qa.gl.domElement.height], dpr: __qa.gl.getPixelRatio(), ...__paper.state() }))));
// A reversed shot is filmed forwards and written backwards, so its handle frames (after the
// out point in film time) are filmed first, at t < 0.
const lead = shot.reverse ? total - Math.round((shot.frames * opt.fps) / 60) : 0;
const t0 = Date.now(); let last = ""; const meta = [];
for (let f = 0; f < total; f++) {
  const idx = shot.reverse ? total - 1 - f : f;
  const file = path.join(out, `f${String(idx).padStart(6, "0")}.png`);
  const [b64, st] = await page.evaluate(async ([t, f, fps, dt]) => {
    const k = __film.shotFrame(t, f, fps) ?? 1;
    if (__paper.wait) { await __paper.wait; __paper.wait = null; } // a page edit being re-rasterised
    __paper.pre();
    __film.frame(t, f, dt * k);
    return [await __film.grab(), { ...__paper.state(), meta: __film.shotMeta ? __film.shotMeta(t, f) : null }];
  }, [(f - lead) / opt.fps, f, opt.fps, dt]);
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  if (st.meta) meta[idx] = st.meta;
  const key = `${st.phase}${st.done ? "+paperDone" : ""}${st.flat ? "+FLAT" : ""}`;
  if (key !== last) { console.log(`${shot.id} f${f} phase ${key} tearT ${st.tearT}`); last = key; }
  if (f % 30 === 0) console.log(`${shot.id} f${f}/${total} ${(((Date.now() - t0) / 1000) / (f + 1)).toFixed(2)} s/frame`);
}
await browser.close();
if (meta.length) fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify(meta));
console.log("done", out, total, "frames");
