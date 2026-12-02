// Top-down map of the s1/s2 corridor (tower alley to the Oval and the Quad arcades), to place the line clear of posts and trunks.
import { enterStanford } from "../shots/_stanford.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const plan = [{ eval: hide }, { run: 1 }, { shot: "map_blank", cam: { pos: [14, 45, 42], target: [14, 0, 41.99], fov: 40 } },
  { shot: "map_a", cam: { pos: [14, 45, 42], target: [14, 0, 41.99], fov: 40, near: 0.06 } },
  { shot: "map_b", cam: { pos: [22, 30, 31], target: [22, 0, 30.99], fov: 40, near: 0.06 } }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
