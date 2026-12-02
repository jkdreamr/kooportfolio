// Stills of the film-only door fix along the s10a table. FILM_FIX=off shows the site as built, for before/after.
import { enterStanford } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
import { doorFix } from "../shots/_stanford_fix.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const on = process.env.FILM_FIX !== "off", tag = on ? "fd_" : "fd0_";
const plan = [{ eval: hide }, { eval: `window.__fx = ${on ? doorFix : "() => 0"}; __fx(0); window.__filmDoor` }, { run: 1 }];
for (const f of [1, 14, 24, 32, 38, 41, 42, 43]) plan.push({ eval: `__fx(${f})` }, { shot: tag + String(f).padStart(2, "0"), cam: { ...tables.s10a[f], near: 0.06 } });
plan.push({ eval: "__fx(40)" }, { shot: tag + "close", cam: { pos: [5.9, 1.5, 52.6], target: [4.6, 1.3, 54.6], fov: 55, near: 0.06 } });
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
