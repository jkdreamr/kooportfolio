// s11: one locked camera over the campus while the hour runs 18.4 -> 21.5 and the lamps come on.
import { enterStanford, pageSetup } from "./_stanford.mjs";
export default {
  id: "s11", frames: 111, pageSetup, setup: enterStanford(18.4),
  frame: (t) => {
    __film.hour(18.4 + (21.5 - 18.4) * (t / (111 / 60)));
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    __film.cam = { pos: [48, 20, 68], target: [18, 8, 24], fov: 34 };
  },
};
