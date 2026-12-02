// w1 (112 f, 4 beats): Writing room (Home), r2's straight push down the room's centre line at the page in the
// typewriter, 3.0 to 4.2 m/s. Film-only: the site's sheet is blank, so the essay title and its opening line (the real
// text of the room's "Essay folder") are typed onto it letter by letter as the lens arrives.
import { enter, hideAvatar, relay } from "./_reveal.mjs";
const TABLE = relay("w1", 112, [0, 2.53, -4.32], 1.55, 3.0, 4.2);
export default {
  id: "w1", frames: 112, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar,
  frame: function (t) {
    const f = Math.min(window.__table.length - 1, Math.round(t * 60)), c = window.__table[f];
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
    if (!window.__sheet) {
      let map = null, std = null, Box = null;
      __qa.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material && o.material.map;
        if (!map && m && !m.isDataTexture && !m.isCompressedTexture && !m.isVideoTexture) map = m;
        if (!std && o.material && o.material.isMeshStandardMaterial) std = o;
        if (!Box && o.geometry.type === "BoxGeometry") Box = o.geometry.constructor;
      });
      if (!map || !std || !Box) throw new Error("w1: nothing to copy for the typed sheet " + [!!map, !!std, !!Box]);
      const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 512;
      const tex = map.clone(); tex.source = new map.source.constructor(cv); tex.repeat.set(1, 1); tex.offset.set(0, 0); tex.rotation = 0;
      tex.flipY = true; tex.colorSpace = "srgb"; tex.generateMipmaps = true; tex.matrixAutoUpdate = true; tex.updateMatrix();
      const mat = std.material.clone(); mat.vertexColors = false; mat.color.set("#ffffff"); mat.map = tex; mat.metalness = 0; mat.roughness = 1;
      const m = new std.constructor(new Box(1.5, 0.76, 0.004), mat); m.position.set(0, 2.536, -4.38); m.rotation.x = -0.15; m.name = "film-typed-sheet";
      __qa.scene.add(m); window.__sheet = { cv, tex };
    }
    const { cv, tex } = window.__sheet, g = cv.getContext("2d");
    const lines = ["A working paper", "", "Understanding the importance", "of the idol training process", "in the popularity of global K-Pop."];
    let n = Math.floor((f - 6) * 1.05);                                  // letters typed so far
    g.fillStyle = "#e3d4a7"; g.fillRect(0, 0, 1024, 512); g.fillStyle = "#231c14"; g.textBaseline = "top";
    lines.forEach((ln, i) => {
      if (n <= 0) return;
      g.font = (i ? "500 46px" : "700 58px") + " 'Courier New', 'Liberation Mono', monospace";
      g.fillText(ln.slice(0, n), 70, 60 + i * 74); n -= ln.length;
    });
    tex.needsUpdate = true;
  },
};
