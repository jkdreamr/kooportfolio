// t1 (196 f; 140 in the cut + 56 that play on the Cognition monitor): #11 IN. Opens on the white sheet in the
// Writing room's typewriter filling the frame; the essay title and its line (the room's real "Essay folder" text) are
// hammered on letter by letter while the lens backs straight away along the sheet's normal to the typewriter and room.
// One straight line, fixed direction. FILM_WIDE=k renders a k-times wider view (same centre) for the screen inset.
import { enter, hideAvatar, linted } from "./_reveal.mjs";
const N = 252, TILT = 0.15, UP = 0.115, S = [0, 2.536 + UP * Math.cos(TILT), -4.38 - UP * Math.sin(TILT)], // the sheet's visible part, above the platen
   WIDE = +(process.env.FILM_WIDE || 1);
const n = [0, Math.sin(TILT), Math.cos(TILT)], fov = (2 * Math.atan(WIDE * Math.tan((50 * Math.PI) / 360)) * 180) / Math.PI;
export const TABLE = linted("t1", Array.from({ length: N + 11 }, (_, f) => {
  // FORWARD: in from the room to the sheet, fast then ever slower, never stopping; from about f100 the typed line is
  // large enough to read (cap height over 20 px at 960x540) and stays so to the end
  const d = 0.58 + 3.0 * Math.exp(-f / 36) + 0.24 * (1 - f / N);
  return { pos: S.map((v, i) => v + n[i] * d), target: S, fov, roll: 0 };
}));
export default {
  id: WIDE > 1 ? "t1_w" : "t1", frames: N, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar,
  frame: function (t) {
    const f = Math.min(window.__table.length - 1, Math.round(t * 60));
    const T_ = window.__table, X_ = Math.max(0, Math.min(T_.length - 1.001, t * 60)), i_ = Math.floor(X_), u_ = X_ - i_, a_ = T_[i_], b_ = T_[i_ + 1], L_ = (p, q) => p.map((v, n) => v + (q[n] - v) * u_);
    const c = { pos: L_(a_.pos, b_.pos), target: L_(a_.target, b_.target), quat: a_.quat && L_(a_.quat, b_.quat), fov: a_.fov + (b_.fov - a_.fov) * u_, hour: a_.hour }; // sub-frame time: the motion blur samples between table entries
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
    if (!window.__sheet) {
      let map = null, std = null, Box = null;
      __qa.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material && o.material.map;
        if (!map && m && !m.isDataTexture && !m.isCompressedTexture && !m.isVideoTexture) map = m;
        if (!std && o.material && o.material.isMeshStandardMaterial) std = o;
        if (!Box && o.geometry.type === "BoxGeometry") Box = o.geometry.constructor;
      });
      if (!map || !std || !Box) throw new Error("t1: nothing to copy for the typed sheet");
      const cv = document.createElement("canvas"); cv.width = 2048; cv.height = 1024;
      const tex = map.clone(); tex.source = new map.source.constructor(cv); tex.repeat.set(1, 1); tex.offset.set(0, 0); tex.rotation = 0;
      tex.flipY = true; tex.colorSpace = "srgb"; tex.generateMipmaps = true; tex.matrixAutoUpdate = true; tex.updateMatrix();
      const mat = std.material.clone(); mat.vertexColors = false; mat.color.set("#000000"); mat.emissive.set("#ffffff"); mat.emissiveMap = tex; mat.emissiveIntensity = 1; mat.metalness = 0; mat.roughness = 1;
      const m = new std.constructor(new Box(1.5, 0.76, 0.004), mat); m.position.set(0, 2.536, -4.38); m.rotation.x = -0.15; m.name = "film-typed-sheet";
      __qa.scene.add(m); window.__sheet = { cv, tex };
    }
    const { cv, tex } = window.__sheet, g = cv.getContext("2d");
    const lines = ["A working paper", "Understanding the importance", "of the idol training process", "in the popularity of global K-Pop."];
    // the title is struck one letter every 2 frames from frame 4, then the lines at 1.6 letters a frame
    const ft = f - 80, typed = ft < 36 ? Math.floor((ft - 4) / 2) : 16 + Math.floor((ft - 36) * 0.85); // the last key lands as the lens arrives
    g.fillStyle = "#f4f1ea"; g.fillRect(0, 0, 2048, 1024); g.textBaseline = "middle"; g.textAlign = "left";
    let n = Math.min(typed, lines.reduce((s, l) => s + l.length, 0)); const total = lines.reduce((s, l) => s + l.length, 0) + 1, ff = Math.floor(f / 2);
    // film-only: the paper jolts a hair with each key (stepped per keystroke), and settles once the line is done
    { const sh = __qa.scene.getObjectByName("film-typed-sheet"); if (sh) sh.position.y = 2.536 + (typed > 0 && typed < total && typed % 2 ? 0.0025 : 0); }
    lines.forEach((ln, i) => {
      if (n <= 0) return;
      const px = i ? 64 : 104; g.font = (i ? "500 " : "700 ") + px + "px 'Courier New', 'Liberation Mono', monospace";
      const w = g.measureText(ln).width, x0 = 1024 - w / 2, y = i ? 400 + (i - 1) * 96 : 260, shown = ln.slice(0, n);
      g.fillStyle = "#231c14"; g.fillText(shown, x0, y);
      if (n <= ln.length && shown.trim()) { // the letter just struck: heavier, a hair low, as the type bar hits
        const last = shown.slice(-1), xl = x0 + g.measureText(shown.slice(0, -1)).width;
        g.fillStyle = "#000000"; g.fillText(last, xl + 1.5, y + 3); g.fillText(last, xl - 1.5, y + 3);
      }
      if (n >= 0 && n <= ln.length && (typed < total || i === lines.length - 1) && (typed < total || ff % 14 < 7)) { // the caret: at the type head, blinking (whole frames) once the page is done
        g.fillStyle = "#231c14"; g.fillRect(x0 + g.measureText(shown).width + 6, y - px * 0.42, px * 0.5, px * 0.84); }
      n -= ln.length;
    });
    tex.needsUpdate = true;
  },
};
