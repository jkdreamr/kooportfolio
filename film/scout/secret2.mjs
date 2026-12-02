import { enterVault } from "../shots/_stanford.mjs";
const info = "(()=>{const out=[]; __qa.scene.traverse(o=>{ if(/player|arrow|marker|avatar/i.test(o.name)) { out.push(o.name+':'+o.visible); o.visible=false; } }); return out})()";
const C = (pos, target, fov = 40) => ({ pos, target, fov });
const plan = [
  { run: 1 }, { shot: "v_wide_avatar", cam: C([-7, 7, 7], [0, 1, -3], 45) },
  { eval: info }, { run: 1 },
  { shot: "v_wide", cam: C([-7, 7, 7], [0, 1, -3], 45) },
  { shot: "v_a0", cam: C([-4.2, 4.6, 3.8], [0, 1.1, -3]) },
  { shot: "v_a1", cam: C([-1.9, 3.2, 0.4], [0, 1.1, -3]) },
  { shot: "v_b0", cam: C([-5.2, 3.4, 3.2], [0, 1.4, -3]) },
  { shot: "v_b1", cam: C([-2.4, 2.6, -0.2], [0, 1.3, -3]) },
  { shot: "v_c0", cam: C([-5.5, 2.2, 1.5], [0, 1.6, -3], 45) },
];
plan.setup = enterVault; plan.settle = 5000;
export default plan;
