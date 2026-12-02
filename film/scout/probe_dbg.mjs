// Debug: does alleyFix survive? Applies it every frame along the s1+s2 line (as the render does) and reports how often it had to re-apply.
import { enterStanford } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
import { alleyFix } from "../shots/_stanford_fix.mjs";
const plan = [{ eval: `window.__fx = ${alleyFix}, 1` }];
for (const f of [0, 60, 120, 140, 190, 214, 300, 330]) plan.push({ eval: `__film.hour(17.6), __fx(), JSON.stringify(window.__fixLog)` }, { shot: "r_" + String(f).padStart(3, "0"), cam: { ...tables.s12[f], near: 0.06 }, run: 1 });
plan.push({ eval: `__fx(), JSON.stringify(window.__fixLog)` });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
