// Probe: capture frames from the real Vite + React Three Fiber app by in-page canvas readback.
// Result on the research VM (SwiftShader, 1920x1080): about 1.7 to 2.0 s per frame after a 34 s warmup.
// This probe runs the app on its own real-time clock, so it proves capture cost and pixel validity,
// NOT frame accuracy. The production stepper must add a film-only entry that sets R3F
// frameloop="never" and calls advance(t) before each readback (see REPORT.md section 2).
// Usage (from repo root, with `npx vite --port 5173` running): node film/research/skills-hyperframes/engine-probe/step.mjs [url] [frames] [outDir]
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const [url = "http://localhost:5173/play", frames = "4", out = "/tmp/engine-probe"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(120000);
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(15000);
// Our rAF callback is registered after R3F's, so it runs after the scene rendered in the same
// frame and the drawing buffer is still valid without preserveDrawingBuffer.
const result = await page.evaluate(
  (n) =>
    new Promise((resolve) => {
      const canvas = document.querySelector("canvas");
      const shots = [];
      const t0 = performance.now();
      const tick = () => {
        const a = performance.now();
        const data = canvas.toDataURL("image/png");
        shots.push({ at: Math.round(a - t0), readbackMs: Math.round(performance.now() - a), data });
        if (shots.length < n) requestAnimationFrame(tick);
        else resolve(shots);
      };
      requestAnimationFrame(tick);
    }),
  +frames,
);
const report = result.map((s, i) => {
  const buf = Buffer.from(s.data.split(",")[1], "base64");
  writeFileSync(`${out}/frame_${String(i).padStart(4, "0")}.png`, buf);
  return { at: s.at, readbackMs: s.readbackMs, bytes: buf.length, sha: createHash("sha256").update(buf).digest("hex").slice(0, 12) };
});
console.log(JSON.stringify(report));
await browser.close();
