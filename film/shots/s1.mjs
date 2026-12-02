// s1: Stanford from low in the west at golden hour. Rise past the falls and strata to the viaduct and Hoover Tower.
import { enterStanford, pageSetup } from "./_stanford.mjs";
export default {
  id: "s1", frames: 223, pageSetup, setup: enterStanford(17.6),
  frame: (t) => {
    const u = t / (223 / 60), L = (a, b) => a.map((v, i) => v + (b[i] - v) * u);
    __film.hour(17.6);
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    __film.cam = { pos: L([-71, -3, 109], [-60, 12, 87]), target: L([2, 6, 60], [5, 11, 56]), fov: 44 };
  },
};
