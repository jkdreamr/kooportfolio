// c1 (84 f, 3 beats) RING CHAIN: Cognition office (Korea), lens straight down, level slide at constant speed (4.6 m/s)
// along one line from the round rug under the globe (r 2.2, at [-8.6, 0.1, -4.6], matching p1's pad) to the round rug
// and cafe table (r 1.7, at [-8.6, 0.1, -11], matching g1's Go bowl). The film-only ceiling is hidden (the lens is above it).
import { enter, linted } from "./_reveal.mjs";
const A = [-8.6, 8.5, -4.6], B = [-8.6, 8.5, -11], N = 84;
const TABLE = linted("c1", Array.from({ length: N + 11 }, (_, f) => {
  const u = f / (N - 1), p = A.map((v, i) => v + (B[i] - v) * u);
  return { pos: p, target: [p[0], p[1] - 8, p[2] - 1e-6], quat: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], fov: 50, roll: 0 };
}));
export default {
  id: "c1", frames: N, setup: enter("korea", "cognition", TABLE),
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    __film.hooks.push(() => {
      __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
      if (window.__shell) window.__shell[3].visible = false;
      if (__film.cam) { __film.cam.near = 0.25; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
  },
  frame: function (t) {
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
  },
};
