// ops (paper session, local): the plate behind the real rip at site speed. The camera is the SITE'S OWN flight camera,
// logged per 30 fps frame from the real peephole (rip.mjs meta.cams -> _site_table.json): exact site poses while the paper
// is in frame (frames 0-46), then the same site path travelled slower (rate eases 1 -> 0.38 over 60 frames) so the dive
// is still moving at frame 222. FILM-ONLY: Stanford and Korea copied beside Home (FAR) at offsets chosen so all three
// Scene fog is pushed FOGK x further out so the far islands read in full colour, not as fog silhouettes.
// sit inside the tear's opening from the site's peek pose.
import fs from "node:fs";
import { homeShot } from "./_home.mjs";
import { FAR, OFFS } from "./_open.mjs";
const T = JSON.parse(fs.readFileSync(new URL("./_site_table.json", import.meta.url)));
const far = FAR.replace(JSON.stringify(OFFS), JSON.stringify(T.offs));
if (far === FAR) throw new Error("OFFS not found in FAR");
// FILM-ONLY: the far copies sit far below Home, inside the engine's height haze, so their materials are drawn without fog.
const NOFOG = `; for (const g of Object.values(window.__far)) g.traverse((o) => { for (const m of [].concat(o.material || [])) { m.fog = false; m.needsUpdate = true; } });`;
const FR = `{ const fg = window.__qa.scene.fog; if (fg) { const b = (window.__fog0 ||= { n: fg.near, f: fg.far, d: fg.density }); const K = ${+(process.env.FOGK || 3)}; if (fg.isFogExp2) fg.density = b.d / K; else { fg.near = b.n * K; fg.far = b.f * K; } } const TAB = ${JSON.stringify(T.tab)}; const x = Math.min(TAB.length - 1, t * 30), i = Math.min(TAB.length - 2, Math.floor(x)), u = x - i, A = TAB[i], B = TAB[i + 1], L = (a, b) => a + (b - a) * u; const q = A.quat.map((v, k) => L(v, B.quat[k])), n = Math.hypot(...q); window.__film.cam = { pos: A.pos.map((v, k) => L(v, B.pos[k])), quat: q.map((v) => v / n), fov: L(A.fov, B.fov) }; }`;
export default homeShot({ id: "ops", frames: 446, preroll: 100000, hours: [+(process.env.H0 || 5.6), +(process.env.H1 || 6.0)], warm: 20, near: 0.3, extraSetup: far + NOFOG + (process.env.NOSH ? "; window.__qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });" : ""), extraFrame: FR });
