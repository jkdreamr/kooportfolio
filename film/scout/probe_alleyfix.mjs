// Applies alleyFix (and separately reports vaultFix-free state) and takes stills along the s1+s2 line, before and after.
import { enterStanford } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
import { alleyFix } from "../shots/_stanford_fix.mjs";
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })`;
const F = [20, 44, 132, 140, 150, 186, 192, 214, 223, 300, 330, 338], cam = (f) => ({ ...tables.s12[f], near: 0.06 });
const plan = [{ eval: `__film.hour(17.6); ${hide}` }, { run: 2 }, { shot: "warm", cam: cam(0) }];
for (const f of F) plan.push({ shot: `a_${String(f).padStart(3, "0")}`, cam: cam(f) });
plan.push({ eval: `(${alleyFix})(0), window.__fixLog` });
for (const f of F) plan.push({ shot: `b_${String(f).padStart(3, "0")}`, cam: cam(f) });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
