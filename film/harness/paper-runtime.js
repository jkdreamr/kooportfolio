// In-page helpers for the paper (page <-> world) shots. Loaded only by paper.mjs.
// The page is filmed as the app's own WebGL paper sheet (PaperLayer), which is what
// the site itself swaps in for the DOM during the tear, so one canvas grab holds
// page, tear and world. Nothing here adds content: it only keeps that sheet drawn
// while the peephole is at rest and moves the sheet's own camera.
(() => {
  const paper = (window.__paper = { view: null, holdRest: false });
  const P = () => window.__qa.peephole;
  // Frame the sheet: (cx, cy) CSS px of the page at screen centre, w = CSS px of page across the frame.
  paper.setView = (cx, cy, w, roll = 0) => { paper.view = { cx, cy, w, roll }; };
  paper.applyView = () => {
    const p = P(), cam = p.sink?.camera, r = p.raster;
    if (!cam || !r) return;
    const v = paper.view ?? { cx: r.width / 2, cy: r.height / 2, w: r.width };
    const dist = r.height / 2 / Math.tan((cam.fov * Math.PI) / 360);
    const z = (dist * v.w) / r.width;
    cam.position.set(v.cx - r.width / 2, r.height / 2 - v.cy, z);
    cam.near = Math.max(1, z * 0.02);
    cam.far = dist * 3 + z;
    cam.rotation.set(0, 0, v.roll ?? 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  // Called once per film frame, before the clock steps.
  paper.pre = () => {
    const p = P();
    if (paper.holdRest && p.phase === "rest") {
      if (p.sheetFrames < 1) p.sheetFrames = 1;
      window.__qa.useStage.getState().setWorldVisible(true);
    }
    p.invalidate?.();
    paper.applyView();
  };
  paper.state = () => {
    const p = P(), s = p.sim;
    return { phase: p.phase, tearT: +(+p.tearT).toFixed(4), auto: p.auto ? +p.auto.t.toFixed(4) : null, tension: +s.tension.toFixed(3), crack: +s.crack.toFixed(3), flat: !!p.flat, mode: window.__qa.useStage.getState().mode, sf: p.sheetFrames, done: p.paperDone, fl: p.flightStarted };
  };
})();
// ---- shot helpers (page side) ----
(() => {
  const paper = window.__paper;
  const P = () => window.__qa.peephole;
  paper.smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (u * 6 - 15) + 10); };
  // Blend two views; width is blended in log space so a push reads as constant-speed travel.
  paper.mix = (a, b, u) => ({ cx: a.cx + (b.cx - a.cx) * u, cy: a.cy + (b.cy - a.cy) * u, w: Math.exp(Math.log(a.w) + (Math.log(b.w) - Math.log(a.w)) * u) });
  paper.use = (v) => paper.setView(v.cx, v.cy, v.w, v.roll ?? 0);
  // Re-rasterise the page for the sheet at a higher texel density than the site's cap of 2
  // (same rasteriser, same DOM), so a macro on the heading is not a blown-up texture.
  paper.sharpen = async (dpr) => {
    const p = P();
    const { rasterizePage } = await import("/src/stage/peephole/raster.ts");
    p.button.style.transform = "";
    const r = rasterizePage(p.root, p.button, dpr);
    if (!r.letter) throw new Error("no letter field");
    p.raster = r; p.glyph = r.letter; p.sink.setRaster(r);
    // The site stores the letter's distance field in 8 bits (0.19 CSS px per level) from a
    // 256 px binary mask: fine at 1x, stair steps at macro scale. Build the same field the
    // same way (same glyph, font, box; raster.ts letterField) at 1024 px, in floats.
    const L = r.letter, n = 1024, tex = p.sink.glyph;
    if (!window.__qa.gl.getContext().getExtension("OES_texture_float_linear")) throw new Error("no float linear");
    const { signedField, floodCounter } = await import("/src/stage/peephole/raster.ts");
    const cs = getComputedStyle(p.button), font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const pad = Math.ceil(parseFloat(cs.fontSize) * 0.12), ctx = Object.assign(document.createElement("canvas"), { width: n, height: n }).getContext("2d");
    ctx.font = font;
    const m = ctx.measureText("Hg"), asc = m.fontBoundingBoxAscent, k = (L.box.height - pad * 2) / (asc + m.fontBoundingBoxDescent || 1);
    ctx.setTransform(n / L.box.width, 0, 0, n / L.box.height, 0, 0);
    ctx.font = font; ctx.fillStyle = "#000"; ctx.textBaseline = "alphabetic";
    ctx.fillText(p.button.textContent.trim()[0], pad, pad + asc * k);
    const px = ctx.getImageData(0, 0, n, n).data, ink = new Uint8Array(n * n);
    let mx = 0, my = 0, cnt = 0;
    for (let i = 0; i < n * n; i++) if ((ink[i] = px[i * 4 + 3] >= 128 ? 1 : 0)) { mx += i % n; my += (i / n) | 0; cnt++; }
    const counter = floodCounter(ink, n, n, Math.round(mx / cnt), Math.round(my / cnt));
    const texelPx = (L.box.width + L.box.height) / 2 / n, out = new Float32Array(n * n * 4);
    [ink, counter].forEach((mask, ch) => {
      const f = signedField(mask, n, n);
      for (let pass = 0; pass < 4; pass++) {
        const src = f.slice(), o = pass % 2 ? n : 1;
        for (let i = n; i < n * n - n; i++) f[i] = (src[i - o] + 2 * src[i] + src[i + o]) / 4;
      }
      for (let i = 0; i < n * n; i++) out[i * 4 + ch] = (Math.max(-1, Math.min(1, (f[i] * texelPx) / L.spread)) * 127 + 128) / 255;
    });
    for (let i = 0; i < n * n; i++) out[i * 4 + 3] = 1;
    tex.image = { data: out, width: n, height: n };
    tex.type = 1015; // THREE.FloatType
    tex.needsUpdate = true;
    return [r.canvas.width, r.canvas.height];
  };
  // Film state: sheet drawn at rest, the world drawn full-frame behind it (the site
  // scissors it to the letter's screen box, which is wrong once the sheet camera moves),
  // no random "tell" stir in the middle of a take.
  // The canvas is pinned to `ratio` device px per CSS px (the engine otherwise adapts its
  // resolution to frame time, which under the virtual clock would resize mid-take).
  paper.arm = (ratio) => {
    const p = P(), st = window.__qa.useStage, gl = window.__qa.gl;
    const setRatio = gl.setPixelRatio.bind(gl);
    gl.setPixelRatio = () => setRatio(ratio);
    gl.setPixelRatio();
    paper.holdRest = true;
    clearTimeout(p.tellTimer);
    st.setState({ setWorldScissor: () => {}, worldScissor: null });
    st.getState().setWorldVisible(true);
  };
})();
