// Node-side setup shared by the sports shots (s3 to s9): reach a world and scene in real time, before the clock freezes.
// Scenes and games mount lazily, so wait for the presented scene and the game's QA handle rather than a fixed time.
export async function enterScene(page, { world = "stanford", scene, gameId, hour = 17.5 }) {
  page.on("console", (m) => { if (m.text().startsWith("[film]")) console.log(m.text()); });
  await page.evaluate(([world, hour]) => { __film.hour(hour); __film.world(world); }, [world, hour]);
  await page.waitForFunction((w) => { const g = __film.G(); return g.world === w && !g.traveling; }, world, { timeout: 600000 });
  // Stand clear of the station so its launcher panel never opens.
  await page.evaluate(() => __film.teleport(0, 40));
  await page.waitForTimeout(3000);
  await page.evaluate((s) => __film.go(s), scene);
  await page.waitForFunction(([s, id]) => __film.G().scene === s && __qa.usePresented.getState().scene === s && (!id || __qa.games[id]), [scene, gameId ?? null], { timeout: 600000 });
  await page.waitForTimeout(8000);
  await page.evaluate(installFx);
}

// Page-side camera helpers for the v2 sports shots (the camera travels with the action; shots end on a whip or a fill).
export function installFx() {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return mul(a, 1 / l); };
  const mix = (a, b, k) => add(mul(a, 1 - k), mul(b, k));
  const st = {};
  window.__fx = {
    sub, add, mul, len, norm, mix,
    smooth: (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); },
    // Unit travel direction of a moving thing, low-passed over tau seconds; `hint` is used until it moves.
    dir(key, p, t, hint, tau = 0.08) {
      const s = (st[key] ??= { p, t, d: norm(hint) });
      const dt = t - s.t, step = sub(p, s.p);
      if (dt > 0 && len(step) / dt > 0.3) s.d = norm(mix(s.d, norm(step), 1 - Math.exp(-dt / tau)));
      s.p = p; s.t = t;
      return s.d;
    },
    // Record a moving point; returns a lookup of where it was at an earlier film time (the camera flies its path).
    path(key, t, p) {
      const h = ((st[key + ":h"] ??= []), st[key + ":h"]);
      h.push([t, p]);
      return (tt) => {
        let i = h.length - 1;
        while (i > 0 && h[i - 1][0] >= tt) i--;
        if (i === 0) return __fx.add(h[0][1], __fx.mul(__fx.sub(h[Math.min(1, h.length - 1)][1], h[0][1]), (tt - h[0][0]) / ((h[1]?.[0] ?? 1) - h[0][0] || 1)));
        const a = h[i - 1], c = h[i];
        return __fx.mix(a[1], c[1], Math.max(0, Math.min(1, (tt - a[0]) / (c[0] - a[0] || 1))));
      };
    },
    // Whip pan toward screen right over the last w seconds before T (and on through the handle frames).
    whip(cam, t, T, w = 0.2, deg = 150) {
      const k = (t - (T - w)) / w;
      if (k <= 0) return cam;
      const a = (deg * Math.PI / 180) * k * k, f = sub(cam.target, cam.pos), c = Math.cos(a), s = Math.sin(a);
      cam.target = add(cam.pos, [f[0] * c - f[2] * s, f[1] * (1 - Math.min(1, k)), f[0] * s + f[2] * c]);
      return cam;
    },
  };
}

// Stanford hub setup and frame grab for x2, as in the stanford session's film/shots/_stanford.mjs (branch film/s-stanford).
// The world switch must happen in real time, before the harness freezes the clock. The app's idle prewarm compiles
// other scenes' shaders a few seconds after the hub goes calm and blocks software GL for minutes mid-render: park it.
export const parkPrewarm = async (page) => {
  const state = await page.evaluate(() => { window.requestIdleCallback = () => 0; return __qa.prewarm?.report?.().state; });
  console.log("prewarm state at setup:", state);
};
export const enterStanford = (hour) => async (page) => {
  await parkPrewarm(page);
  await page.evaluate((h) => { __film.world("stanford"); __film.hour(h); }, hour);
  await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 900000 });
  await page.waitForTimeout(8000);
};
// Runs in the page after the freeze (serialised, so self-contained). Replaces the harness grab (canvas.toBlob on
// the WebGL canvas, which intermittently spins the llvmpipe GPU process forever on this world) with a synchronous
// readPixels of the frame just drawn, encoded through a 2D canvas. Same pixels, no GPU readback race.
export const hubPageSetup = async () => {
  const gl = __qa.gl, ctx = gl.getContext();
  let c2 = null, g2 = null, buf = null, img = null;
  __film.grab = () => {
    const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight;
    if (!c2 || c2.width !== w || c2.height !== h) { c2 = document.createElement("canvas"); c2.width = w; c2.height = h; g2 = c2.getContext("2d"); buf = new Uint8Array(w * h * 4); img = g2.createImageData(w, h); }
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, null);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
    gl.resetState();
    const d = img.data, row = w * 4;
    for (let y = 0; y < h; y++) d.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    for (let i = 3; i < d.length; i += 4) d[i] = 255;
    g2.putImageData(img, 0, 0);
    return new Promise((res) => c2.toBlob((b) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(",") + 1)); r.readAsDataURL(b); }, "image/png"));
  };
  // The first grabbed frame after the freeze comes out blank white (whatever the camera), so spend it here.
  for (let i = 0; i < 2; i++) { __film.frame(0, 0, 1); await __film.grab(); }
};
