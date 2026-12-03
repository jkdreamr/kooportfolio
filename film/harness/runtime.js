// Page-side film runtime (injected after clock.js). Film-only; the site never loads this.
// window.__film.cam = { pos:[x,y,z], target:[x,y,z] | quat:[x,y,z,w], fov, roll, near, far } overrides the
// main camera at the moment of every render call, after the app's own camera logic has run.
(() => {
  const film = window.__film;
  film.cam = null;
  film.hooks = []; // functions (tSeconds, frame) run before each stepped frame
  film.hideUi = () => {
    if (document.getElementById("film-css")) return;
    const s = document.createElement("style");
    s.id = "film-css";
    // Keep only WebGL canvases; everything else (HUD, cards, toasts, labels) is invisible but still mounted.
    s.textContent = `body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important} html,body{background:#000 !important;cursor:none !important}`;
    document.head.appendChild(s);
  };
  film.showUi = () => document.getElementById("film-css")?.remove();
  let patched = null;
  film.install = () => {
    const qa = window.__qa;
    if (!qa?.gl || patched === qa.gl) return !!patched;
    const gl = qa.gl, THREE_V3 = qa.camera.position.constructor;
    const orig = gl.render.bind(gl);
    const tmp = new THREE_V3(), up = new THREE_V3(0, 1, 0);
    gl.render = (scene, camera) => {
      const c = film.cam;
      if (c && camera === window.__qa.camera) {
        camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
        if (c.quat) camera.quaternion.set(c.quat[0], c.quat[1], c.quat[2], c.quat[3]);
        else {
          camera.up.copy(up);
          camera.lookAt(tmp.set(c.target[0], c.target[1], c.target[2]));
          if (c.roll) camera.rotateZ(c.roll);
        }
        let dirty = false;
        if (c.fov && camera.fov !== c.fov) (camera.fov = c.fov), (dirty = true);
        if (c.near && camera.near !== c.near) (camera.near = c.near), (dirty = true);
        if (c.far && camera.far !== c.far) (camera.far = c.far), (dirty = true);
        if (dirty) camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
      }
      if (film.pre && camera === window.__qa.camera) film.pre(camera); // last word on world state the app sets from the camera in its own frame loop
      if (film.blind && camera === window.__qa.camera) { camera.position.set(0, 9000, 0); camera.lookAt(tmp.set(0, 19000, 1)); camera.updateMatrixWorld(true); } // frames that are stepped but not kept: look at empty sky
      return orig(scene, camera);
    };
    patched = gl;
    return true;
  };
  // ---- world helpers (all use the app's own QA handles; nothing here changes site code) ----
  const qa = () => window.__qa;
  // Hold the daylight clock at an exact hour (0-24). Call every frame for a time-lapse.
  film.hour = (h) => { const c = qa().daylightClock; c.heldBy = "film"; c.hour = h; };
  film.G = () => qa().game.getState();
  // Instant world switch from the hub: "home" | "stanford" | "korea".
  film.world = (w) => { const g = film.G(); if (g.world !== w) g.travel(w, w === "korea" || g.world === "korea" ? "plane" : "train"); };
  film.go = (scene) => film.G().go(scene);
  film.teleport = (x, z) => { qa().runtime.x = x; qa().runtime.z = z; };
  // Start a real journey (train or plane); then drive qa.journey.seek (0..1) while journey.phase === "ride".
  film.journey = (destination, mode) => qa().game.setState({ travelRequest: { destination, mode } });
  // Run n world frames without capturing (to settle state changes, e.g. after a world switch).
  film.run = (n, dtMs = 1000 / 30) => { for (let i = 0; i < n; i++) film.step(dtMs); window.__qa.gl.getContext().finish(); };
  // PNG of the WebGL canvas itself (no DOM, no CSS fades), as base64. Call right after film.frame in the same task.
  film.grab = () => new Promise((res) => window.__qa.gl.domElement.toBlob((b) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(",") + 1)); r.readAsDataURL(b); }, "image/png"));
  // Motion blur by sub-frame accumulation: film.accumulate() adds the frame just rendered (call in the same task as
  // film.frame) to a float buffer in linear light; film.resolve() returns the average as a base64 PNG and clears it.
  let acc = null, accN = 0, cv = null, ctx = null; const toLin = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; toLin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  film.accumulate = () => {
    const src = window.__qa.gl.domElement, w = src.width, h = src.height;
    if (!cv || cv.width !== w || cv.height !== h) { cv = document.createElement("canvas"); cv.width = w; cv.height = h; ctx = cv.getContext("2d", { willReadFrequently: true }); acc = null; }
    if (!acc) { acc = new Float32Array(w * h * 3); accN = 0; }
    ctx.drawImage(src, 0, 0); const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { acc[j] += toLin[d[i]]; acc[j + 1] += toLin[d[i + 1]]; acc[j + 2] += toLin[d[i + 2]]; }
    accN++;
  };
  film.resolve = () => {
    const img = ctx.createImageData(cv.width, cv.height), d = img.data, enc = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { d[i] = enc(acc[j] / accN); d[i + 1] = enc(acc[j + 1] / accN); d[i + 2] = enc(acc[j + 2] / accN); d[i + 3] = 255; }
    ctx.putImageData(img, 0, 0); acc = null;
    return new Promise((res) => cv.toBlob((b) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(",") + 1)); r.readAsDataURL(b); }, "image/png"));
  };
  // One film frame: set time-dependent state, advance the world by dt, render.
  film.frame = (tSec, frame, dtMs) => {
    film.install();
    for (const h of film.hooks) h(tSec, frame);
    const n = film.step(dtMs);
    window.__qa.gl.getContext().finish();
    return n;
  };
})();
