// x2: THE RUN, Stanford leg. Street level along the row of doors (gym, Kappa Sigma, math lab, badminton) at golden hour,
// constant heading (+x) and speed, the view yawed left of the heading so the street streams right to left.
// The camera reaches RUN.tear exactly at the out point; the tear is composited there by the paper session. With a level
// camera and constant heading that point stays at one screen position for the whole shot: RUN.screen.
import { enterStanford, hubPageSetup, installFx } from "./_sports.mjs";
export const RUN = { speed: 16, height: 2.3, fov: 55, yawLeftDeg: 25, start: [6, 2.3, 21.7], tear: [6 + 16 * 56 / 60, 2.3, 21.7], screen: [0.752, 0.5] };
export default {
  id: "x2",
  frames: 56,
  preroll: 0,
  setup: async (page) => { await enterStanford(17.9)(page); await page.evaluate(installFx); },
  pageSetup: hubPageSetup,
  frame: (t) => {
    __film.hour(17.9);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    const x = 6 + 16 * t, a = (25 * Math.PI) / 180;
    __film.cam = { pos: [x, 2.3, 21.7], target: [x + Math.cos(a) * 10, 2.3, 21.7 - Math.sin(a) * 10], fov: 55, near: 0.1 };
  },
};
