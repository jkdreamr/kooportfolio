// Node-side setup shared by the stanford shots. The world switch must happen in real time,
// before the harness freezes the clock (a frozen switch hangs the software GL process).
// The app's idle prewarm (src/game/engine/prewarm.ts) compiles other scenes' shaders a few seconds after the hub
// goes calm; under software GL that blocks the GPU process for minutes in the middle of a render. It waits on
// requestIdleCallback, so park it there. Nothing drawn in the shot depends on it.
export const parkPrewarm = async (page) => {
  const state = await page.evaluate(() => { window.requestIdleCallback = () => 0; return __qa.prewarm?.report?.().state; });
  console.log("prewarm state at setup:", state);
};
export const enterStanford = (hour) => async (page) => {
  await parkPrewarm(page);
  await page.evaluate((h) => { __film.world("stanford"); __film.hour(h); }, hour);
  await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 900000 });
  // On a hardware GPU the draw-call count passes 260 before the campus is built, and the film-only fixes that measure
  // the baked mesh (lamp tops, moved props) then find nothing. Wait for the baked Oval lamp post itself.
  await page.waitForFunction(() => { const S = __qa.scene, v = new __qa.camera.position.constructor(); let hit = false; S.updateMatrixWorld(true);
    S.traverse((o) => { const p = o.isMesh && !o.isInstancedMesh && o.visible && o.geometry?.attributes.position; if (hit || !p || p.count < 20000) return;
      for (let i = 0; i < p.count && !hit; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); hit = v.y > 1 && v.y < 4 && Math.abs(v.x - 17.711) < 0.25 && Math.abs(v.z - 26.0087) < 0.25; } });
    return hit; }, null, { timeout: 900000, polling: 1000 });
  await page.waitForTimeout(8000);
};
export const enterVault = async (page) => {
  await enterStanford(17.6)(page);
  await page.evaluate(() => __film.teleport(10, 40));
  await page.waitForTimeout(1500);
  await page.evaluate(() => __film.go("secret"));
  await page.waitForFunction(() => __film.G().scene === "secret", null, { timeout: 900000 });
  await page.waitForTimeout(25000);
};
// Runs in the page after the freeze (serialised, so self-contained). Replaces the harness grab (canvas.toBlob on
// the WebGL canvas, which intermittently spins the llvmpipe GPU process forever on this world) with a synchronous
// readPixels of the frame just drawn, encoded through a 2D canvas. Same pixels, no GPU readback race.
// Clock values at shot time 0, per pass (render.mjs sets __film.shotId). FILM_AMBIENT='{"s12":{"env":3}}' overrides for a scan.
export const AMBIENT = { s12: { wild: 1.45 }, s13: { wild: 1.45 }, s11n: { wild: 1.45 }, s11u: { wild: 1.45 }, ...JSON.parse(process.env.FILM_AMBIENT ?? "{}") };
const pageSetupFn = async () => {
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
  // About 19 stepped frames after the freeze the sunlit surfaces brighten in one frame (seen at frame 18 of a 60 fps render
  // and frame 20 of a 30 fps one, so it counts frames, not seconds). Spend those frames here, 1 ms each, before frame 0.
  for (let i = 0; i < 40; i++) __film.frame(0, 0, 1);
  // Ambient clocks. Each is a counter the app advances by a capped delta per drawn frame, so its value at the freeze
  // is however many frames the load happened to draw, and everything driven by it differs run to run:
  //   wild = wildlifeClock.seconds (birds, ducks, pond life, the plane), env = envUniforms.uEnvTime (leaf sway, ripples),
  //   life = lifeSignals.clock (life sprites).
  // Pinned per pass: tableFrame sets each to s0 + shot time on every sub-frame, so re-renders, chunked renders and other
  // machines repeat the same ambient state. The values are the ones the approved 960x540 passes were rendered at,
  // found by film/harness/ambient_scan.mjs against the approved frames (see AMBIENT above).
  const A = __AMBIENT__[__film.shotId] ?? {};
  const mods = { wild: ["/src/game/core/wildlife.ts", (m) => [m.wildlifeClock, "seconds"]], env: ["/src/game/world/env/uniforms.ts", (m) => [m.envUniforms.uEnvTime, "value"]], life: ["/src/game/core/life.ts", (m) => [m.lifeSignals, "clock"]] };
  window.__amb = [];
  for (const k in A) { const [o, key] = mods[k][1](await import(mods[k][0])); window.__amb.push({ o, k: key, s0: A[k] }); }
};
export const pageSetup = { toString: () => pageSetupFn.toString().replace("__AMBIENT__", JSON.stringify(AMBIENT)) };
