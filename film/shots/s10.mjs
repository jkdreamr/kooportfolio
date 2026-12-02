// s10: the Hoover Tower secret room. Descend toward the open chest of gold coins.
import { enterVault, pageSetup } from "./_stanford.mjs";
export default {
  id: "s10", frames: 112, pageSetup, setup: enterVault,
  frame: (t) => {
    const u = t / (112 / 60), L = (a, b) => a.map((v, i) => v + (b[i] - v) * u);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    __film.cam = { pos: L([-3.4, 5.2, 2.6], [-1.9, 3.4, 0.4]), target: [0, 1.1, -3], fov: 40 };
  },
};
