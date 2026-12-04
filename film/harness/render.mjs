// Deterministic offline renderer for the real world.
//   node film/harness/render.mjs <shot.mjs> [--w 1920 --h 1080 --fps 60 --from 0 --to N --out dir --url http://localhost:5199]
//                                           [--subframes 4 --shutter 0.5]
// Motion blur: --subframes N renders N sub-frames per output frame, spread evenly over the first --shutter (default
// 0.5 = 180 degrees) of the frame interval, and averages them in linear light. The shot's frame function is called as
// frame(t, f, fps) with t the SUB-FRAME time in seconds and f the whole output frame: animate motion from t, and step
// lighting or anything else that must change in one frame from f. The world advances by the sub-frame interval.
// A shot module exports: { id, duration (s), setup?(page) (Node side, before freezing time),
//   pageSetup? (function serialised into the page), frame: function (t, f, fps) serialised into the page; it sets
//   window.__film.cam and any world state }, or `path` (keys for camera.mjs) instead of frame.
// Frames are PNGs named f000000.png; finished frames are skipped, so a render can resume.
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { cameraPath } from "./camera.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = { w: 1920, h: 1080, fps: 60, url: "http://localhost:5199", settle: 6 };
const shotFile = argv.shift();
for (let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, "")] = isNaN(+argv[i + 1]) ? argv[i + 1] : +argv[i + 1];
const shot = (await import(pathToFileURL(path.resolve(shotFile)))).default;
const total = shot.frames ? Math.round((shot.frames * opt.fps) / 60) : Math.round(shot.duration * opt.fps), from = opt.from ?? 0, to = opt.to ?? total;
const out = path.resolve(opt.out ?? `film/out/${shot.id}_${opt.w}x${opt.h}_${opt.fps}${opt.subframes > 1 ? `_mb${opt.subframes}` : ""}`);
fs.mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? fs.readdirSync("/opt/.devin/chrome/chrome").map((d) => `/opt/.devin/chrome/chrome/${d}/chrome-linux64/chrome`)[0];
// GL backend. Default: Mesa llvmpipe through ANGLE (CPU). FILM_GL=swiftshader: SwiftShader (CPU). FILM_GL=gpu: a hardware
// GPU (NVIDIA EGL/Vulkan); FILM_ANGLE picks the ANGLE backend for it (default vulkan) and the render aborts if WebGL still
// reports a software renderer, so a GPU job can never silently fall back to CPU.
const gpu = process.env.FILM_GL === "gpu", angle = process.env.FILM_ANGLE ?? "vulkan";
const glArgs = process.env.FILM_GL === "swiftshader" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : gpu ? [`--use-angle=${angle}`, ...(angle === "vulkan" ? ["--enable-features=Vulkan"] : []), "--enable-gpu", "--disable-gpu-driver-bug-workarounds"] : ["--use-angle=gl-egl"];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--headless=new", "--use-gl=angle", ...glArgs, "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--force-device-scale-factor=1"] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.addInitScript({ path: path.join(here, "clock.js") });
await page.addInitScript({ path: path.join(here, "runtime.js") });
// FILM_LOAD_FPS caps the real-time frame rate while the world loads (default 2 with FILM_GL=gpu, off otherwise): see clock.js.
const loadFps = +(process.env.FILM_LOAD_FPS ?? (gpu ? 2 : 0));
if (loadFps > 0) await page.addInitScript(`window.__film.rafMs = ${1000 / loadFps}`);
await page.goto(opt.url + (shot.route ?? "/play") + `?tier=${opt.tier ?? "high"}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__qa?.gl && window.__qa?.scene && window.__qa?.game, null, { timeout: 900000 });
const glName = await page.evaluate(() => { const g = __qa.gl.getContext(), e = g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); });
console.log("webgl renderer:", glName);
if (gpu && /llvmpipe|swiftshader|softpipe/i.test(glName)) { console.error("FILM_GL=gpu but WebGL is on a software renderer; aborting"); await browser.close(); process.exit(2); }
if (shot.setup) await shot.setup(page, opt);
await page.waitForFunction(() => { let el = window.__qa.gl.domElement; while (el && el !== document.body) { if (el.style.opacity !== "" && parseFloat(el.style.opacity) < 0.999) return false; el = el.parentElement; } return true; }, null, { timeout: 300000 });
await page.waitForTimeout(opt.settle * 1000); // let assets, shaders and warm-up finish in real time
await page.evaluate(() => { __film.hideUi(); __film.install(); __film.freeze(); });
await page.evaluate((id) => { __film.shotId = id; }, shot.id);
if (shot.pageSetup) await page.evaluate(`(${shot.pageSetup.toString()})()`);
if (shot.frame) await page.evaluate(`window.__film.shotFrame = (${shot.frame.toString()})`);
console.log("state", JSON.stringify(await page.evaluate(() => ({ canvas: [__qa.gl.domElement.width, __qa.gl.domElement.height], dpr: __qa.gl.getPixelRatio(), shadows: __qa.gl.shadowMap.enabled, wclock0: window.__wclock0, wclock: window.__wclock }))));
const camAt = shot.path ? cameraPath(shot.path) : null;
const sub = Math.max(1, Math.round(opt.subframes ?? 1)), shutter = opt.shutter ?? 0.5;
const dt = 1000 / opt.fps, pre = shot.preroll ?? 30;
// Pre-roll: run the world up to the first requested frame so resumed renders match a straight-through render.
const start = Math.max(0, from - pre);
// The first read of the WebGL canvas into the accumulation canvas can come back empty on a hardware GPU: spend it here
// (no world step), and stop rather than write a frame if one still reads back empty.
if (sub > 1) for (let i = 0; i < 2; i++) await page.evaluate(async () => { __film.accumulate(); await __film.resolve(); });
let t0 = Date.now();
for (let f = start; f < to; f++) {
  const t = f / opt.fps, file = path.join(out, `f${String(f).padStart(6, "0")}.png`);
  const cam = !camAt ? null : sub > 1 ? Array.from({ length: sub }, (_, k) => camAt(t + (shutter * k) / sub / opt.fps)) : camAt(t);
  const want = f >= from && !(fs.existsSync(file) && !opt.force);
  const b64 = await page.evaluate(async ([t, f, fps, dt, cam, want, N, sh]) => {
    if (N <= 1) { if (cam) __film.cam = cam; if (__film.shotFrame) __film.shotFrame(t, f, fps); __film.frame(t, f, dt); return want ? __film.grab() : null; }
    for (let s = 0; s < N; s++) { const ts = t + (sh * s) / N / fps; if (cam) __film.cam = cam[s]; if (__film.shotFrame) __film.shotFrame(ts, f, fps);
      __film.frame(ts, f, s ? (dt * sh) / N : dt * (1 - (sh * (N - 1)) / N)); if (want) __film.accumulate(); }
    return want ? __film.resolve() : null;
  }, [t, f, opt.fps, dt, cam, want, sub, shutter]);
  if (b64 && sub > 1 && (await page.evaluate(() => __film.blank))) { console.error(`frame ${f} read back empty; not written. Re-run to resume.`); await browser.close(); process.exit(3); }
  if (b64) fs.writeFileSync(file, Buffer.from(b64, "base64"));
  if (!want) continue;
  if ((f - from) % 30 === 0) console.log(`${shot.id} f${f}/${to} ${(((Date.now() - t0) / 1000) / (f - start + 1)).toFixed(2)} s/frame`);
}
await browser.close();
console.log(`timing: ${(to - start)} frames x ${sub} sub-frame(s), ${(((Date.now() - t0) / 1000) / (to - start)).toFixed(2)} s per output frame (frame loop only, excludes load)`);
console.log("done", out);
