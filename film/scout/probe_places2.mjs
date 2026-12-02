// Scout stills for the show-around cut: the Quad push toward Memorial Church, the frontage street west end, the pond by the boathouse.
import { enterStanford } from "../shots/_stanford.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const v = (n, pos, target) => ({ shot: n, cam: { pos, target, fov: 70, near: 0.06 } });
const plan = [{ eval: hide }, { run: 1 }, v("q_blank", [20, 2.2, 26], [20, 2.2, 60]),
  v("q1", [20, 2.2, 26], [20, 2.2, 60]), v("q2", [20, 2.2, 34], [20, 2.2, 60]), v("q3", [20, 2.2, 40], [20, 2.2, 60]), v("q4", [20, 2.2, 46], [20, 2.2, 60]), v("q5", [20, 2.2, 52], [20, 2.5, 60]),
  v("w1", [20, 1.6, 21.7], [-20, 1.6, 21.7]), v("w2", [8, 1.6, 21.7], [-20, 1.6, 21.7]), v("w3", [-2, 1.6, 21.7], [-20, 1.6, 26]), v("w4", [-8, 1.8, 24], [-26, 0.5, 41]), v("w5", [-15, 1.8, 31], [-26, 0.5, 41]), v("w6", [-20, 1.5, 36], [-26, 0.3, 41]),
  v("b1", [-20, 2, 50], [-8, 1.5, 42]), v("b2", [-34, 3, 41], [-8, 1.5, 42])];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
