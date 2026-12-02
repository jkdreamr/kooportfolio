// Software-GL frame-time benchmark for the /play Home island hub.
// Frames are driven by stepping a hooked requestAnimationFrame with a virtual
// clock (1/60 s per step), never by wall clock. Each step is timed with the
// real clock around: all rAF callbacks (R3F update + render + post) and then
// gl.finish() so the software rasteriser has actually produced the pixels.
//
// Run from the repo root (uses the repo's @playwright/test), dev server up:
//   node film/research/tools-mcp/bench/bench.mjs --name=swiftshader --w=1920 --h=1080 \
//     --flags="--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader"
import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";

const arg = (k, d) => { const m = process.argv.find((a) => a.startsWith(`--${k}=`)); return m ? m.slice(k.length + 3) : d; };
const CHROME = arg("chrome", "/opt/.devin/chrome/chrome/linux-156.0.8078.47/chrome-linux64/chrome");
const NAME = arg("name", "swiftshader");
const W = +arg("w", 1920), H = +arg("h", 1080);
const TIER = arg("tier", "high");
const VIEW = arg("view", "diorama");
const WARM = +arg("warm", 8), N = +arg("n", 30);
const HEADLESS = arg("headless", "1") === "1";
const PROBE = arg("probe", "0") === "1";
const CAPTURE = arg("capture", "1") === "1";
const OUT = arg("out", "/tmp/koo-bench");
const flags = arg("flags", "--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader").split(" ").filter(Boolean);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME, headless: HEADLESS,
  args: [...flags, "--ignore-gpu-blocklist", "--disable-gpu-watchdog", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", `--window-size=${W},${H}`],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.addInitScript(() => {
  try { localStorage.setItem("qa-no-welcome", "1"); sessionStorage.setItem("stage-qa", "1"); } catch {}
  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  const B = (window.__bench = { manual: false, queue: [], id: 1 << 20, vnow: 0, realNow });
  window.requestAnimationFrame = (cb) => { if (!B.manual) return realRaf(cb); B.queue.push(cb); return ++B.id; };
  performance.now = () => (B.manual ? B.vnow : realNow());
  B.enter = () => { B.vnow = realNow(); B.manual = true; };
  // One deterministic frame: advance virtual time, run every queued rAF callback, force completion.
  B.step = (dtMs = 1000 / 60) => {
    const gl = window.__qa.gl.getContext();
    B.vnow += dtMs;
    const q = B.queue; B.queue = [];
    const t0 = realNow();
    for (const cb of q) cb(B.vnow);
    const t1 = realNow();
    gl.finish();
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t2 = realNow();
    return { js: t1 - t0, finish: t2 - t1, total: t2 - t0, cbs: q.length };
  };
});
page.on("pageerror", (e) => console.error("pageerror", String(e).slice(0, 200)));
await page.goto(`http://localhost:5173/play?tier=${TIER}`, { waitUntil: "load" });

const info = async () => page.evaluate(() => {
  const q = window.__qa || {}; const c = document.querySelector("canvas");
  if (!q.gl) return { ready: false };
  const gl = q.gl.getContext(); const e = gl.getExtension("WEBGL_debug_renderer_info");
  const st = q.useStage.getState();
  return { ready: st.ready && st.hudRevealed, tier: st.tier, renderer: gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER), version: gl.getParameter(gl.VERSION),
    buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], canvas: c && [c.width, c.height], pixelRatio: q.gl.getPixelRatio(),
    calls: q.gl.info.render.calls, triangles: q.gl.info.render.triangles, programs: q.gl.info.programs?.length, view: q.useWorldView.getState().view };
});
const tLoad = Date.now();
let s;
for (;;) { await page.waitForTimeout(2000); s = await info(); if (s.ready || Date.now() - tLoad > 300000) break; if (PROBE && s.renderer) break; }
const result = { name: NAME, flags, headless: HEADLESS, requested: [W, H], tier: TIER, view: VIEW, loadSeconds: (Date.now() - tLoad) / 1000, info: s };
if (PROBE || !s.ready) { console.log(JSON.stringify(result)); await browser.close(); process.exit(s.ready || PROBE ? 0 : 1); }

if (VIEW === "explore") { await page.evaluate(() => window.__qa.useWorldView.setState({ view: "explore" })); await page.waitForTimeout(6000); }
await page.waitForTimeout(3000);
await page.evaluate(() => window.__bench.enter());
const frames = [];
for (let i = 0; i < WARM + N; i++) {
  const f = await page.evaluate(() => { const g = window.__qa.gl; g.info.autoReset = true; const r = window.__bench.step(); return { ...r, calls: g.info.render.calls, tris: g.info.render.triangles }; });
  if (i >= WARM) frames.push(f);
}
const stat = (xs) => { const a = [...xs].sort((x, y) => x - y); const q = (p) => a[Math.min(a.length - 1, Math.floor(a.length * p))]; return { mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), median: +q(0.5).toFixed(1), p90: +q(0.9).toFixed(1), min: +a[0].toFixed(1), max: +a[a.length - 1].toFixed(1) }; };
result.info = await info();
result.frames = N;
result.msPerFrame = stat(frames.map((f) => f.total));
result.jsMs = stat(frames.map((f) => f.js));
result.finishMs = stat(frames.map((f) => f.finish));
result.rafCallbacksPerStep = frames[0].cbs;

const save = () => writeFileSync(`${OUT}/${NAME}-${W}x${H}-${VIEW}.json`, JSON.stringify(result, null, 2));
save(); // frame timings are safe on disk before the capture probes run
if (CAPTURE) try {
  // Capture cost, each added on top of one rendered step.
  const time = async (fn, n = 3) => { const xs = []; for (let i = 0; i < n; i++) { await page.evaluate(() => window.__bench.step()); const t = Date.now(); await fn(i); xs.push(Date.now() - t); } return stat(xs); };
  const cdp = await page.context().newCDPSession(page);
  result.capture = {};
  result.capture.cdpPngMs = await time(async (i) => { const r = await cdp.send("Page.captureScreenshot", { format: "png" }); if (i === 0) writeFileSync(`${OUT}/${NAME}-${W}x${H}-${VIEW}.png`, Buffer.from(r.data, "base64")); });
  // Readback in the same task as the render (drawing buffer is still valid there).
  result.capture.readPixelsMs = await time(() => page.evaluate(() => { window.__bench.step(); const gl = window.__qa.gl.getContext(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const b = new Uint8Array(w * h * 4); const t = window.__bench.realNow(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return window.__bench.realNow() - t; }));
  result.capture.canvasToBlobPngMs = await time(() => page.evaluate(async () => { window.__bench.step(); const c = window.__qa.gl.domElement; const blob = await new Promise((r) => c.toBlob(r, "image/png")); return blob.size; }));
} catch (e) { result.captureError = String(e).slice(0, 300); }
console.log(JSON.stringify(result));
save();
await browser.close();
