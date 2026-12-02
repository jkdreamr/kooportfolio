// Stills for the s1 drop: lens straight down beside Hoover Tower's door face (z 55.0) at two distances and six heights.
import { enterStanford } from "../shots/_stanford.mjs";
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })`;
const plan = [{ eval: `__film.hour(17.6); ${hide}` }, { run: 2 }];
for (const off of [0.45, 1.1, 1.8]) for (const y of [16, 14.5, 13, 11.5, 10, 8.5])
  plan.push({ shot: `face_${off}_${y}`, cam: { pos: [5.4, y, 55.0 - off], target: [5.4 + 0.004 * 0.31, y - 1, 55.0 - off - 0.004 * 0.95], fov: 70, roll: 0, near: 0.06 } });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
