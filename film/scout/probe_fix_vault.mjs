// Stills of the film-only vault shell along the s10b table. FILM_FIX=off shows the site as built, for before/after.
import { enterVault } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
import { vaultFix } from "../shots/_stanford_fix.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const on = process.env.FILM_FIX !== "off", tag = on ? "fv_" : "fv0_";
const plan = [{ eval: hide }, { eval: `window.__fx = ${on ? vaultFix : "() => 0"}; __fx(0); 1` }, { run: 1 }];
for (const f of [1, 2, 12, 24, 30, 45, 60, 67, 72, 76]) plan.push({ shot: tag + String(f).padStart(2, "0"), cam: { ...tables.s10b[f], near: 0.06 } });
plan.push({ shot: tag + "wide", cam: { pos: [-8, 3.2, -9], target: [6, 2.2, 8], fov: 70, near: 0.06 } }, { shot: tag + "up", cam: { pos: [0, 1.6, 6], target: [3, 4.5, -6], fov: 70, near: 0.06 } });
plan.setup = enterVault; plan.settle = 3000;
export default plan;
