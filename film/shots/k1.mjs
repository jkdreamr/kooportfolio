// k1 (56 f, 2 beats) RING CHAIN PROOF: writing room (Home), one straight ease-in line down at the typewriter's "O" key
// (top row, ninth key, at [0.84, 2.1, -3.94]), the key at the frame centre; the key is struck on beat 1 and the black
// inside its "O" fills the lens on beat 2 (k2's speaker cone). Film-only: the site's keys are blank cream cylinders, so
// every key gets a dark face, and this one a flat black face with a cream "O" ring; the strike is animated here.
import { enter, linted } from "./_reveal.mjs";
const K = [0.84, 2.1, -3.94], el = (50 * Math.PI) / 180, DIR = [0, Math.sin(el), Math.cos(el)], N = 56;
const TABLE = linted("k1", Array.from({ length: N + 11 }, (_, f) => {
  const u = Math.min(1, f / (N - 5)), d = 0.015 + 3.4 * (1 - u * u);
  return { pos: K.map((v, i) => v + DIR[i] * d), target: K, fov: 50, roll: 0 };
}));
export default {
  id: "k1", frames: N, setup: enter("home", "writing", TABLE),
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    const V = __qa.camera.position.constructor, keys = [];
    __qa.scene.traverse((o) => { if (o.isMesh && o.geometry.type === "CylinderGeometry" && o.material.color && o.material.color.getHexString() === "d7c89e") keys.push(o); });
    if (keys.length !== 27) throw new Error("k1: " + keys.length + " keys");
    const Mesh = keys[0].constructor, Cyl = keys[0].geometry.constructor, mat = (hex) => { const m = keys[0].material.clone(); m.color.set(hex); m.vertexColors = false; return m; };
    const dark = mat("#161616"), cream = mat("#efe6cf"), black = mat("#000000");
    black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);\n#include <dithering_fragment>"); };
    black.customProgramCacheKey = () => "film-flat-black";
    const disc = (r, m, at) => { const o = new Mesh(new Cyl(r, r, 0.001, 48), m); o.position.set(at[0], at[1], at[2]); __qa.scene.add(o); return o; };
    window.__okey = null;
    for (const k of keys) {
      const p = new V().setFromMatrixPosition(k.matrixWorld), s = new V().setFromMatrixScale(k.matrixWorld);
      k.geometry.computeBoundingBox(); const top = p.y + k.geometry.boundingBox.max.y * s.y, isO = Math.abs(p.x - 0.84) < 0.02 && Math.abs(p.z + 3.94) < 0.02;
      const face = disc(0.066, isO ? black : dark, [p.x, top + 0.002, p.z]);
      if (isO) window.__okey = { dy: top + 0.002 - 2.1, parts: [face, disc(0.05, cream, [p.x, top + 0.003, p.z]), disc(0.036, black, [p.x, top + 0.004, p.z])].map((o) => [o, o.position.y]), key: k, y0: k.position.y };
    }
    if (!window.__okey) throw new Error("k1: O key not found");
    __film.hooks.push(() => {
      __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
      if (__film.cam) { __film.cam.near = 0.005; __film.cam.far = 4000; }
    });
    const c = window.__cam0; if (c) __film.cam = c;
    __film.run(40);
  },
  frame: function (t) {
    const f = Math.round(t * 60), c = window.__table[f], k = window.__okey, dy = k.dy;
    const g = f - 26, press = g < 0 ? 0 : g < 2 ? g / 2 : Math.max(0, 1 - (g - 2) / 5), drop = 0.05 * press; // down on beat 1 (f28)
    k.key.position.y = k.y0 - drop; for (const [o, y] of k.parts) o.position.y = y - drop;
    __film.cam = { pos: [c.pos[0], c.pos[1] + dy, c.pos[2]], target: [c.target[0], c.target[1] + dy, c.target[2]], fov: c.fov, roll: 0 };
  },
};
