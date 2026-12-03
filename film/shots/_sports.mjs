import { installFix } from "./_fix.mjs";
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
  await page.evaluate(installFix);
  await page.evaluate((v) => { window.__cuOn = !!v; }, process.env.FILM_CU ?? "");
  // FILM_MODE=lock: the same take through the object-lock rig (launch-films device 2). FILM_MODE=hits: the long
  // court-level take that the bounce cuts are selected from (device 15). film/shots/sports_cut.mjs lists the ranges.
  await page.evaluate((v) => { window.__mode = v; }, process.env.FILM_MODE ?? "");
  await page.evaluate((v) => { window.__frames = v; }, +process.env.FILM_FRAMES || 0);
}

// Page-side camera helpers for the v2 sports shots (steady rule: fixed view axis, the camera travels with the action on one line or arc, no roll, no whip).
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
    // Critically damped follow of a vec3 (no steps in value or velocity): takes the snap out of aim changes.
    soft(key, v, t, tau = 0.06) {
      const s = (st[key + ":s"] ??= { x: v, d: [0, 0, 0], t });
      const dt = t - s.t; s.t = t;
      if (dt <= 0) return s.x;
      // First step: take the subject's own speed, so the follow does not start from rest.
      if (!s.go) { s.go = 1; s.d = mul(sub(v, s.x), 1 / dt); s.x = v; return v; }
      const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, w = 1 / tau;
      for (let i = 0; i < n; i++) {
        s.d = add(s.d, mul(sub(mul(sub(v, s.x), w * w), mul(s.d, 2 * w)), h));
        s.x = add(s.x, mul(s.d, h));
      }
      return s.x;
    },
    // Remember where a camera was and how fast it moved, so a later free flight can leave from it without a kink.
    track(key, pos, t) {
      const s = (st[key + ":v"] ??= { p: pos, t: t - 1, v: [0, 0, 0] });
      if (t > s.t) { s.v = mul(sub(pos, s.p), 1 / (t - s.t)); s.p = pos; s.t = t; }
      return s;
    },
    // Free flight from {p, v, t}: velocity eases from v to v1 over tau, position stays continuous.
    coast(from, v1, t, tau = 0.15) {
      const dt = t - from.t;
      return add(add(from.p, mul(v1, dt)), mul(sub(from.v, v1), tau * (1 - Math.exp(-dt / tau))));
    },
    // Steady rule: every camera goes through here. No roll; logged so film/qa/sports_check.mjs can run check() on it.
    // Object lock (launch-films device 2): the registered object sits 40% from the left and 55% from the top at 12% of
    // frame width. Fixed level heading H (the object's travel direction at the start of the take), fixed offset, no
    // look-at: the camera is parented to the object and everything else streams past.
    reg(p, size, H) { st.reg = { p, size, H: norm([H[0], 0, H[2]]) }; },
    lockCam({ p, size, H }, fov = 40) {
      const tv = Math.tan((fov * Math.PI) / 360), th = (tv * 16) / 9, d = size / (0.12 * 2 * th);
      const R = norm([-H[2], 0, H[0]]), off = add(add(mul(H, d), mul(R, -0.2 * d * th)), [0, -0.1 * d * tv, 0]);
      const pos = sub(p, off);
      return { pos, target: add(pos, mul(H, 10)), fov, near: Math.min(0.05, d / 4) };
    },
    // Round-object joins (film/RINGS.md): a = the round thing the shot opens on, b = the one it ends on; each is
    // { p, r } or a function returning it. On the first frame a, and on the last frame (t = end) b, sits at the frame
    // centre spanning FRAC of the frame height. Applied just before the draw, after the world and the contact fixes
    // have moved everything, so the disc is centred on what is drawn. Only the camera's position moves, along and
    // across the shot's one fixed view direction; its distance to the object closes or opens at a constant zoom rate
    // (geometric), with no ease after or before a join.
    join(a, b, t, end, ta = 0.4, tb = 0.45, hold = 0) {
      st.join = { a, b, t, end, ta, tb, hold }; // hold: seconds the opening object stays fully locked before the lens lets go
      if (st.jh) return; st.jh = 1;
      __fix.pre(() => {
        const j = st.join, cam = st.base, c = __qa.camera; if (!j || !cam || window.__mode === "lock" || (window.__cuOn && __fix.cu)) return;
        const D = norm(sub(cam.target, cam.pos)), k = __fx.FRAC * Math.tan((cam.fov * Math.PI) / 360);
        let pos = cam.pos, near = cam.near ?? 0.05;
        const pull = (o, w) => {
          if (!o || w <= 0) return; if (typeof o === "function") o = o();
          const d = o.d ?? o.r / k, L = len(sub(o.p, pos)), th = Math.tan((cam.fov * Math.PI) / 360);
          // o.off = [x, y] puts the object off-centre on screen (half-frame units, +x right, +y up) by sliding the lens sideways.
          const R = norm([-D[2], 0, D[0]]), U = [R[1] * D[2] - R[2] * D[1], R[2] * D[0] - R[0] * D[2], R[0] * D[1] - R[1] * D[0]];
          const ox = (o.off?.[0] ?? 0) * d * th * (16 / 9), oy = (o.off?.[1] ?? 0) * d * th;
          const at = sub(sub(sub(o.p, mul(D, d)), mul(R, ox)), mul(U, oy));
          pos = mix(pos, at, L > d * 1.05 ? (L - d ** w * L ** (1 - w)) / (L - d) : w); near = Math.min(near, Math.max(o.d ? 0.0012 : 0.004, (len(sub(o.p, pos)) - (o.rs ?? o.r)) / 3));
        };
        pull(j.a, Math.min(1, Math.max(0, 1 - (j.t - j.hold) / j.ta)));
        pull(j.b, Math.min(1, Math.max(0, (j.t - (j.end - j.tb)) / j.tb)));
        if (st.floorY != null && pos[1] < st.floorY) pos = [pos[0], st.floorY, pos[2]]; // the lens never dips under the ground between two pulls
        __film.cam = { ...cam, pos, target: add(pos, mul(D, 10)), near, roll: 0 }; if (window.__jdbg) console.log("[film] jcam " + j.t.toFixed(3) + " " + pos.map((x) => x.toFixed(3)) + " near " + near.toFixed(4) + " base " + cam.pos.map((x) => x.toFixed(3))); // the harness applies it in the draw that follows
        console.log("[film] cam " + JSON.stringify([pos, add(pos, mul(D, 10))].map((v) => v.map((x) => +x.toFixed(4)))));
      });
    },
    // Pass-through joins: the lens's distance from the centre of a round object of radius r (rs: centre to surface
    // along the view axis), n frames from the cut. On the cut frame the lens is just off the surface; 3 frames from
    // the cut the object still covers the whole 16:9 frame; the distance changes at a constant zoom rate between.
    pass(n, r, fov, rs = r) {
      const fill = (r / Math.sin(Math.atan(Math.tan((fov * Math.PI) / 360) * 2.04))) * 0.92, touch = rs * 1.12;
      return Math.max(touch, fill) === touch ? touch : touch * (fill / touch) ** Math.min(1, Math.max(0, n) / 3);
    },
    // Joins, pass 7. The object's height as a fraction of the frame height n frames from the cut (n = 0: the cut frame on
    // the incoming side, the last frame on the outgoing side): 0.9 at n = 2, x1.5 per frame toward the cut, /1.5 away from
    // it. Frames n = 0 and 1 are the cover frames (the surface texture is composited there, qa/cover.py).
    grow(n, r, fov, rs = r, F2 = 0.9) { return Math.max(rs * 1.12, r / (Math.max(0.14, F2 * 1.5 ** (2 - Math.max(0, n))) * Math.tan((fov * Math.PI) / 360))); },
    // Film-only surface textures (approved): painted once on a canvas, drawn on the game's own object.
    async T3() { return (st.T3 ??= await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js"))); },
    floor(y) { st.floorY = y; },
    st3() { return st.T3; },
    canvas(w, h, paint, sd = 7) { const c = document.createElement("canvas"); c.width = w; c.height = h; let q = sd; paint(c.getContext("2d"), w, h, () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296); const t = new st.T3.CanvasTexture(c); t.colorSpace = st.T3.SRGBColorSpace; t.anisotropy = 8; return t; },
    paint: {
      // Skate wheel tread: pale urethane with dirt scuffs across it and one dark flat spot, so the spin reads.
      tread(x, w, h, r) { x.fillStyle = "#d9d2bd"; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${60 + 60 * r() | 0},${50 + 50 * r() | 0},${40 + 40 * r() | 0},${0.25 + 0.5 * r()})`; x.fillRect(r() * w, 0, 2 + 10 * r() * r(), h); } x.fillStyle = "#5b5148"; x.fillRect(w * 0.1, 0, w * 0.06, h); x.fillStyle = "#b3402c"; x.fillRect(w * 0.55, h * 0.3, w * 0.12, h * 0.4); },
      // Wheel face: urethane, radial scuffs, the bearing (dark ring, steel shield) and the axle nut.
      hub(x, w, h, r) { const c = w / 2; x.fillStyle = "#d9d2bd"; x.fillRect(0, 0, w, h); x.translate(c, c); for (let i = 0; i < 70; i++) { const a = r() * 6.283, l = c * (0.5 + 0.5 * r()); x.strokeStyle = `rgba(70,60,50,${0.2 + 0.5 * r()})`; x.lineWidth = 1 + 4 * r(); x.beginPath(); x.moveTo(Math.cos(a) * c * 0.45, Math.sin(a) * c * 0.45); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }
        x.fillStyle = "#b3402c"; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, c * 0.95, 0.2, 0.75); x.fill();
        x.fillStyle = "#2a2826"; x.beginPath(); x.arc(0, 0, c * 0.48, 0, 7); x.fill(); x.fillStyle = "#8d9096"; x.beginPath(); x.arc(0, 0, c * 0.38, 0, 7); x.fill();
        x.fillStyle = "#3a3c40"; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * 1.047) * c * 0.2, Math.sin(i * 1.047) * c * 0.2); x.fill(); x.fillStyle = "#c9ccd2"; x.beginPath(); x.arc(0, 0, c * 0.08, 0, 7); x.fill(); },
      // Shuttle cork: cream kid leather, speckled, a dark stitched band where the feathers root, meridian seams.
      cork(x, w, h, r) { x.fillStyle = "#e9dfc3"; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(120,95,60,${0.08 + 0.2 * r()})`; x.fillRect(r() * w, r() * h, 2 + 3 * r(), 2 + 3 * r()); }
        for (let i = 0; i < 6; i++) { x.fillStyle = "rgba(96,70,44,0.55)"; x.fillRect((i / 6) * w, h * 0.3, 5, h * 0.7); }
        x.fillStyle = "#4a2f1c"; x.fillRect(0, h * 0.2, w, h * 0.1); x.fillStyle = "#f4ecd6"; for (let i = 0; i < 48; i++) x.fillRect((i / 48) * w, h * 0.235, w / 110, h * 0.03);
        x.fillStyle = "#b8a37c"; x.fillRect(0, 0, w, h * 0.2); for (let i = 0; i < 16; i++) { x.fillStyle = "#6d5a3c"; x.fillRect((i / 16) * w, 0, w / 60, h * 0.2); } x.fillStyle = "#b3402c"; x.fillRect(w * 0.3, h * 0.5, w * 0.07, h * 0.12); },
      // Football: pebbled brown leather, white stripe near each point, white laces along one seam. (LatheGeometry: u along the length, v round the ball.)
      leather(x, w, h, r) { x.fillStyle = "#8a4f2b"; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const d = r() < 0.5; x.fillStyle = d ? `rgba(40,18,8,${0.1 + 0.2 * r()})` : `rgba(190,125,80,${0.08 + 0.14 * r()})`; x.beginPath(); x.arc(r() * w, r() * h, 1.5 + 2 * r(), 0, 7); x.fill(); }
        x.fillStyle = "rgba(28,12,5,0.8)"; for (let i = 0; i < 4; i++) x.fillRect(0, ((i + 0.5) / 4) * h - 2, w, 4);
        x.fillStyle = "#f1ece0"; x.fillRect(w * 0.13, 0, w * 0.035, h); x.fillRect(w * 0.835, 0, w * 0.035, h);
        x.fillRect(w * 0.36, h * 0.125 - 5, w * 0.28, 10); for (let i = 0; i < 8; i++) x.fillRect(w * (0.375 + i * 0.0355), h * 0.125 - h * 0.035, w * 0.011, h * 0.07); },
      leatherBump(x, w, h, r) { x.fillStyle = "#808080"; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.25)"; x.beginPath(); x.arc(r() * w, r() * h, 1.5 + 2 * r(), 0, 7); x.fill(); }
        x.fillStyle = "#202020"; for (let i = 0; i < 4; i++) x.fillRect(0, ((i + 0.5) / 4) * h - 3, w, 6);
        x.fillStyle = "#ffffff"; x.fillRect(w * 0.36, h * 0.125 - 5, w * 0.28, 10); for (let i = 0; i < 8; i++) x.fillRect(w * (0.375 + i * 0.0355), h * 0.125 - h * 0.035, w * 0.011, h * 0.07); },
      // Basketball (SphereGeometry: u round, v pole to pole): seams = the equator, two meridians, and the two side loops.
      hoopSeams(x, w, h, lw) { x.lineWidth = lw; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); for (const u of [0, 0.5, 1]) { x.moveTo(u * w, 0); x.lineTo(u * w, h); }
        for (const u0 of [0.25, 0.75]) for (const sg of [-1, 1]) { for (let k = 0; k <= 60; k++) { const v = k / 60, u = u0 + sg * (0.2 - 0.11 * Math.sin(v * Math.PI) ** 1.5); k ? x.lineTo(u * w, v * h) : x.moveTo(u * w, v * h); } } x.stroke(); },
      hoopball(x, w, h, r) { x.fillStyle = "#cf6a2a"; x.fillRect(0, 0, w, h); for (let i = 0; i < 30000; i++) { x.fillStyle = r() < 0.5 ? `rgba(90,35,10,${0.1 + 0.2 * r()})` : `rgba(240,150,90,${0.08 + 0.14 * r()})`; x.beginPath(); x.arc(r() * w, r() * h, 1.5 + 1.5 * r(), 0, 7); x.fill(); }
        x.strokeStyle = "#17110d"; __fx.paint.hoopSeams(x, w, h, 9); },
      hoopBump(x, w, h, r) { x.fillStyle = "#808080"; x.fillRect(0, 0, w, h); for (let i = 0; i < 30000; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.25)"; x.beginPath(); x.arc(r() * w, r() * h, 1.5 + 1.5 * r(), 0, 7); x.fill(); }
        x.strokeStyle = "#000000"; __fx.paint.hoopSeams(x, w, h, 11); },
    },
    // Film-only studio light for the three balls: a matcap (key from upper left, soft fill, a small highlight, darker rim), so each
    // reads as a lit solid whatever the venue's own lights do; the surface relief comes from a bump map.
    matcap() { if (st.mc) return st.mc; const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), im = x.createImageData(256, 256), L = norm([-0.45, 0.6, 0.66]), Hh = norm([-0.45, 0.6, 1.66]);
      for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const nx = (i - 127.5) / 127.5, ny = -(j - 127.5) / 127.5, r2 = Math.min(1, nx * nx + ny * ny), nz = Math.sqrt(1 - r2);
        const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), sp = Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]) ** 40, v = 0.3 + 0.62 * d + 0.1 * (1 - nz) ** 3 + 0.35 * sp, o = (j * 256 + i) * 4;
        im.data[o] = Math.min(255, 255 * v); im.data[o + 1] = Math.min(255, 255 * v * 0.985); im.data[o + 2] = Math.min(255, 255 * (v * 0.95 + 0.03 * (1 - d))); im.data[o + 3] = 255; }
      x.putImageData(im, 0, 0); const t = new st.T3.CanvasTexture(c); t.colorSpace = st.T3.SRGBColorSpace; return (st.mc = t); },
    lit(o = {}) { const m = new st.T3.MeshMatcapMaterial({ matcap: __fx.matcap(), fog: false, ...o }); return m; },
    // The game's football, re-skinned: a pointed prolate ball (lathe; long axis y, unit half-length and radius, scaled to the ball's
    // own semi-axes), pebbled leather, four seams, laces standing proud along one seam, a white stripe near each point.
    football(ax, k = 1) { const T = st.T3, pts = []; for (let i = 0; i <= 40; i++) { const y = -1 + (2 * i) / 40; pts.push(new T.Vector2(Math.max(0.001, Math.cos((y * Math.PI) / 2) ** 0.8), y)); }
      const lg = new T.LatheGeometry(pts, 48), uv = lg.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); /* the paint runs along the ball: stripes ring the ends, laces lie along one seam */
      const m = new T.Mesh(lg, __fx.lit({ map: __fx.canvas(2048, 1024, __fx.paint.leather, 11), bumpMap: __fx.canvas(2048, 1024, __fx.paint.leatherBump, 12), bumpScale: 3 })); m.scale.set(ax[0] * k, ax[1] * k, ax[2] * k); m.frustumCulled = false; return m; },
    // The basketball, re-skinned: orange pebbled composite, thin black channel seams in the real eight-panel layout.
    basketball(r) { const T = st.T3, m = new T.Mesh(new T.SphereGeometry(r, 48, 32), __fx.lit({ map: __fx.canvas(2048, 1024, __fx.paint.hoopball, 13), bumpMap: __fx.canvas(2048, 1024, __fx.paint.hoopBump, 14), bumpScale: 3 })); m.frustumCulled = false; return m; },
    // One dusk sky family across the six sports: every sky shader in the scene (zenith / mid / horizon uniforms) takes
    // the course's dusk colours, scaled by k (one step darker on each cut).
    sky(k = 1) { const T = st.T3, c = (h) => new T.Color(h).multiplyScalar(k); let n = 0; __qa.scene.traverse((o) => { const u = o.material?.uniforms; if (u?.topColor && u?.horizonColor) { const g = (h) => { const q = c(h), l = 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b, w = +(window.__sksat ?? 0.35); return q.lerp(new T.Color(l, l, l), 1 - w); }; u.topColor.value = g("#1c2a6e"); u.midColor.value = g("#2e3072"); u.horizonColor.value = g("#4a3a78"); u.veilColor.value = g("#3f3676"); n++; return; } if (!u?.zenith || !u?.horizon) return; u.zenith.value.copy(c("#1c2a6e")); u.horizon.value.copy(c("#4a3a78")); u.mid?.value.copy(c("#2e3072")); n++; }); if (__qa.scene.background?.isColor) __qa.scene.background.copy(c("#4a3a78")); return n; },
    FRAC: 0.7,
    set(cam) {
      st.base = cam;
      if (window.__mode === "lock" && st.reg) cam = __fx.lockCam(st.reg);
      // Close-up QA pass (FILM_CU=1): same take, the lens parked on the contact point. Not the film's camera.
      if (window.__cuOn && __fix.cu) cam = { ...__fix.cu, near: 0.05 };
      __film.cam = { ...cam, roll: 0 };
      if (!st.join) console.log("[film] cam " + JSON.stringify([cam.pos, cam.target].map((v) => v.map((x) => +x.toFixed(4)))));
    },
    // The one rig for subject shots: the camera sits on a fixed view axis `d` behind the subject, `dist` back. The view
    // never turns, so the subject holds one place in frame and only grows as dist closes.
    axis(subject, d, dist, fov, lift = 0) {
      const pos = add(sub(subject, mul(d, dist)), [0, lift, 0]);
      return { pos, target: add(pos, mul(d, 10)), fov, near: 0.05 };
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
