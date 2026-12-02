// x2: THE RUN, Stanford leg. Along the row of doors (gym, Kappa Sigma, math lab, badminton) at golden hour. The camera
// travels on one heading (+x) at one speed for the whole shot. Over the first 60% it dives from above the arcade to
// head height, banked, with the view swinging from the shopfronts round to the street ahead; for the last 40% it is
// level with a fixed view, so RUN.tear (reached exactly at the out point) holds one screen position, RUN.screen,
// from RUN.lockFrom on. The tear is composited there by the paper session.
import { enterStanford, hubPageSetup, installFx } from "./_sports.mjs";
export const RUN = { speed: 16, height: 2.3, fov: 55, yawLeftDeg: 25, start: [6, 3.5, 21.7], tear: [6 + 16 * 56 / 60, 2.3, 21.7], screen: [0.752, 0.5], lockFrom: 0.6 };
export default {
  id: "x2",
  frames: 56,
  preroll: 0,
  setup: async (page) => { await enterStanford(17.9)(page); await page.evaluate(installFx); },
  pageSetup: hubPageSetup,
  frame: (t) => {
    __film.hour(17.9);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    const x = 6 + 16 * t, m = 1 - __fx.smooth(t / (0.6 * 56 / 60)), a = ((25 + 28 * m) * Math.PI) / 180, y = 2.3 + 1.2 * m;
    __film.cam = { pos: [x, y, 21.7], target: [x + Math.cos(a) * 10, y - 1.6 * m, 21.7 - Math.sin(a) * 10], roll: 0.28 * m, fov: 55, near: 0.1 };
  },
};
