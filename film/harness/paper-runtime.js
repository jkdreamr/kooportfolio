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
    // paper.fov: a long lens far from the sheet, so paper that lifts toward the lens does not grow or slide in frame
    if (paper.fov) cam.fov = paper.fov;
    const dist = r.height / 2 / Math.tan((cam.fov * Math.PI) / 360);
    const z = (dist * v.w) / r.width;
    if (v.pos) {
      // Free camera in sheet space (x right, y up, z out of the page, CSS px, origin at the page centre).
      cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
      cam.up.set(0, 1, 0);
      cam.lookAt(v.look[0], v.look[1], v.look[2] ?? 0);
      if (v.roll) cam.rotateZ(v.roll);
      cam.near = v.near ?? 2; cam.far = 60000;
    } else {
      cam.position.set(v.cx - r.width / 2, r.height / 2 - v.cy, z);
      if (paper.lock) { cam.quaternion.identity(); cam.up.set(0, 1, 0); }
      cam.near = Math.max(1, z * 0.02);
      cam.far = dist * 3 + z;
      cam.rotation.set(0, 0, v.roll ?? 0);
    }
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
  paper.use = (v) => { paper.view = v; };
  // Distance at which the flat sheet exactly fills the frame.
  paper.dist = () => { const p = P(); return p.raster.height / 2 / Math.tan((p.sink.camera.fov * Math.PI) / 360); };
  // Screen position (0..1, y down) of page points given in CSS px: for the film layer (film/comp).
  paper.project = (pts) => {
    const p = P(), cam = p.sink.camera, r = p.raster, V = cam.position.constructor;
    paper.applyView();
    return pts.map(([x, y]) => { const v = new V(x - r.width / 2, r.height / 2 - y, 0).project(cam); return [+(v.x / 2 + 0.5).toFixed(5), +(0.5 - v.y / 2).toFixed(5)]; });
  };
  // The sun and moon discs are pinned to the screen, not the world: hide them when the camera turns.
  // (The app rewrites the uniform every frame, so it is set again at draw time: see arm.)
  paper.discs = (on) => { paper.hideDiscs = !on; };
  // World position of the sky's cloud billboard nearest to a direction from the world camera.
  paper.cloud = (pos, dir, only) => {
    const g = window.__qa.scene.getObjectByName("env-clouds"), mesh = g.children.find((c) => c.isInstancedMesh);
    const V = g.position.constructor, M = new g.matrix.constructor(); let best = null, bd = -2;
    g.updateMatrixWorld(true);
    for (let i = 0; i < mesh.count; i++) {
      if (only != null && i !== only) continue;
      mesh.getMatrixAt(i, M);
      const w = new V().setFromMatrixPosition(M).applyMatrix4(mesh.matrixWorld), v = w.clone().sub(new V(...pos)).normalize();
      const dot = v.x * dir[0] + v.y * dir[1] + v.z * dir[2];
      if (dot > bd) { bd = dot; best = { i, pos: w.toArray() }; }
    }
    return best;
  };
  // World camera that turns and moves with the sheet camera, so the sheet stands in the world.
  // base: world position of the page centre; az: world heading (deg) the page faces away from; scale: m per CSS px.
  paper.worldCam = (base, az, scale, fov) => {
    const cam = P().sink.camera, V = cam.position.constructor, a = (az * Math.PI) / 180;
    paper.applyView();
    const F = [Math.sin(a), 0, Math.cos(a)], R = [-Math.cos(a), 0, Math.sin(a)];
    const m = (v) => [R[0] * v.x + F[0] * -v.z, v.y, R[2] * v.x + F[2] * -v.z];
    const d = m(new V(0, 0, -1).applyQuaternion(cam.quaternion)), o = m(cam.position);
    const pos = [base[0] + o[0] * scale, base[1] + o[1] * scale, base[2] + o[2] * scale];
    return (window.__film.cam = { pos, dir: d, target: [pos[0] + d[0] * 100, pos[1] + d[1] * 100, pos[2] + d[2] * 100], fov: fov ?? cam.fov });
  };
  // Re-rasterise the page for the sheet at a higher texel density than the site's cap of 2
  // (same rasteriser, same DOM), so a macro on the heading is not a blown-up texture.
  paper.sharpen = async (dpr) => {
    const p = P();
    paper.rdpr = dpr;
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
  // The selection tool's edits (o1): text removed from the page as laid out (visibility, so
  // nothing reflows), then the sheet is re-rasterised from the DOM. what: "first" | "nav".
  paper.words = () => {
    const h = P().root.querySelector("h1"), tn = h.querySelector("span").firstChild, r = document.createRange();
    const box = (a) => [a.left, a.top, a.right, a.bottom];
    r.setStart(tn, 0); r.setEnd(tn, tn.textContent.lastIndexOf(" ")); const first = box(r.getBoundingClientRect());
    r.setStart(tn, tn.textContent.length - 1); r.setEnd(tn, tn.textContent.length); const K = r.getBoundingClientRect();
    const dot = h.querySelector(".name-period").getBoundingClientRect(), nav = P().root.querySelector("nav").getBoundingClientRect();
    return { first, koo: [K.left, K.top, dot.right, K.bottom], nav: box(nav) };
  };
  paper.erase = (what) => {
    const root = P().root;
    if (what === "nav") root.querySelector("nav").style.visibility = "hidden";
    else {
      const sp = root.querySelector("h1 span"), tn = sp.firstChild, cut = tn.textContent.lastIndexOf(" ") + 1;
      const rest = tn.splitText(cut), hid = document.createElement("span");
      hid.style.visibility = "hidden"; sp.insertBefore(hid, rest); hid.appendChild(tn);
    }
    paper.wait = paper.sharpen(paper.rdpr);
  };
  // Film state: sheet drawn at rest, the world drawn full-frame behind it (the site
  // scissors it to the letter's screen box, which is wrong once the sheet camera moves),
  // no random "tell" stir in the middle of a take.
  // The canvas is pinned to `ratio` device px per CSS px (the engine otherwise adapts its
  // resolution to frame time, which under the virtual clock would resize mid-take).
  paper.arm = (ratio, real) => {
    const p = P(), st = window.__qa.useStage, gl = window.__qa.gl;
    const setRatio = gl.setPixelRatio.bind(gl);
    gl.setPixelRatio = () => setRatio(ratio);
    gl.setPixelRatio();
    paper.holdRest = true;
    const draw = gl.render;
    gl.render = (scene, camera) => {
      // paper.key = [r, g, b] (0..1): the world is not drawn; whatever shows past the paper is this flat colour, so the
      // take can be keyed and other pictures laid behind the tear in film/comp (pass "behind").
      const sheet = camera === P().sink?.camera;
      if (paper.key && !sheet) { // every picture that is not the paper: the world, its sky pass
        if (!gl.getRenderTarget()) { gl.state.buffers.color.setMask(true); gl.state.buffers.depth.setMask(true); gl.state.buffers.color.setClear(paper.key[0], paper.key[1], paper.key[2], 1, false); gl.clear(true, true, false); }
        return;
      }
      if (sheet && paper.lock) { paper.applyView(); camera.updateMatrixWorld(); }
      // paper.still: the pinch does not drag, turn or swell the letter and the sheet round it: the word stays as printed
      if (sheet && paper.still) { const u = P().sink.material.uniforms; u.uPull.value.set(0, 0); u.uLetter.value.set(0, 0); u.uScale.value = 1; u.uAngle.value = 0; }
      if (paper.hideDiscs && camera === window.__qa.camera) {
        if (!paper.sky) window.__qa.scene.traverse((o) => { if (!paper.sky && o.material?.uniforms?.sunShown) paper.sky = o; });
        if (paper.sky) paper.sky.material.uniforms.sunShown.value = 0;
      }
      return draw.call(gl, scene, camera);
    };
    clearTimeout(p.tellTimer);
    if (real) return; // the site's own scissor and visibility
    st.setState({ setWorldScissor: () => {}, worldScissor: null });
    st.getState().setWorldVisible(true);
  };
})();
