// Stills straight down beside Hoover Tower's door face at several heights and offsets, to place the s1 plumb drop.
import { enterStanford } from "../shots/_stanford.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const plan = [{ eval: hide }, { run: 1 }];
for (const z of [54.58, 54.75]) for (const y of [20, 17, 14, 11, 8, 5]) plan.push({ shot: `dr_${z}_${String(y).padStart(2, "0")}`, cam: { pos: [5.41, y, z], target: [5.41, y - 8, z - 0.05], fov: 70, near: 0.06 } });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
