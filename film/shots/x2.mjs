// x2: THE RUN, Stanford leg. Along the row of doors (gym, Kappa Sigma, math lab, badminton) at golden hour. One straight
// line at one speed, descending from above head height to just over the villagers, lens along the line of travel, no
// roll. The camera reaches RUN.tear exactly at the out point; looking along the line, that point is the frame centre
// for the whole shot. The tear is composited there by the paper session.
import { steady, check } from "../harness/steady.mjs";
import { enterStanford, hubPageSetup, installFx } from "./_sports.mjs";
export const RUN = { speed: 16, fov: 55, start: [6, 3.4, 21.7], tear: [6 + 16 * 56 / 60, 2.1, 21.7], screen: [0.5, 0.5] };
export const table = steady([RUN.start, RUN.tear], { frames: 56, fov: 55, smooth: 0 });
check(table, 60, {}, "x2");
export default {
  id: "x2",
  frames: 56,
  preroll: 0,
  setup: async (page) => { await enterStanford(17.9)(page); await page.evaluate(installFx); page.on("console", (m) => { if (m.text().startsWith("[film]")) console.log(m.text()); }); },
  pageSetup: hubPageSetup,
  frame: (t) => {
    __film.hour(17.9);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    const u = (t * 60) / 56, A = [6, 3.4, 21.7], B = [6 + 16 * 56 / 60, 2.1, 21.7], pos = __fx.mix(A, B, u);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(__fx.norm(__fx.sub(B, A)), 8)), fov: 55, near: 0.1 });
  },
};
