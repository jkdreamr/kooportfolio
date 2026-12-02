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
      return orig(scene, camera);
    };
    patched = gl;
    return true;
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
