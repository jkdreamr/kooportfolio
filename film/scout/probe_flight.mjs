// Stills along the s1+s2 flight table (every N frames) to check clearance before a render.
import { enterStanford } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const T = [...tables.s1.slice(0, 223), ...tables.s2];
const plan = [{ eval: hide }, { run: 1 }];
for (const f of [1, 60, 80, 90, 100, 115, 130, 145, 160, 180, 195, 210, 223, 240, 280, 334]) plan.push({ shot: "pf_" + String(f).padStart(3, "0"), cam: { ...T[f], near: 0.06 } });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
