// k2 (84 f, 3 beats) RING CHAIN PROOF: Beat Lab (Home). Starts with the black of a stage speaker's woofer cone filling
// the lens (k1's "O") and pulls straight back from it, level, the cone at the frame centre, at one constant rate
// (0.5 m to 10 m). Film-only: the cone (the site's is dark blue-grey, at [-7.7, 1.4, -6.88], radius 0.59) is drawn
// flat black. The Beat Lab game is not running in this rough proof.
import { enter, linted } from "./_reveal.mjs";
const S = [-7.7, 1.4, -6.86], N = 84;
const TABLE = linted("k2", Array.from({ length: N + 11 }, (_, f) => {
  const d = 0.5 * Math.pow(10 / 0.5, f / (N - 1));
  return { pos: [S[0], S[1], S[2] + d], target: S, fov: 50, roll: 0 };
}));
export default {
  id: "k2", frames: N, setup: enter("home", "music", TABLE),
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    const V = __qa.camera.position.constructor, v = new V(), near = [];
    __qa.scene.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.getHexString() !== "7d8b9a" && Math.hypot(v.setFromMatrixPosition(o.matrixWorld).x + 7.7, v.y - 1.4) < 0.1 && Math.abs(v.z + 6.8) < 0.4 && o.geometry.type !== "BoxGeometry") near.push(o); });
    if (near.length < 1) throw new Error("k2: speaker cone not found");
    const black = near[0].material.clone();
    black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);\n#include <dithering_fragment>"); };
    black.customProgramCacheKey = () => "film-flat-black"; for (const o of near) o.material = black;
    __film.hooks.push(() => {
      __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
      if (__film.cam) { __film.cam.near = 0.05; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
  },
  frame: function (t) {
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
  },
};
