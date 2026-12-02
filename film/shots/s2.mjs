// s2: push over the Oval's red S to the Quad arcades and Memorial Church.
import { enterStanford, pageSetup } from "./_stanford.mjs";
export default {
  id: "s2", frames: 112, pageSetup, setup: enterStanford(17.9),
  frame: (t) => {
    const u = t / (112 / 60), L = (a, b) => a.map((v, i) => v + (b[i] - v) * u);
    __film.hour(17.9);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    __film.cam = { pos: L([20, 13, 10], [20, 8, 29]), target: L([20, 5, 52], [20, 7, 60]), fov: 40 };
  },
};
