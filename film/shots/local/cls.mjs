// cls (paper session, local): the plate behind paper_close, the mirror of ops. Same three islands, locked dusk hour, flown
// on the site's own flight path in REVERSE: output frame i (30 fps) shows table pose 45 + g(203 - i), g(u) = u - a u^2,
// so frames 203-248 are exactly the site poses the reversed rip was filmed with (45..0) and frames 0-202 rise out of the
// plaza with continuous speed. FILM-ONLY: islands lie folded flat but keep their colour (popup.mjs with the paper mix
// switched off, radius 0, for Home; the far copies, which sit far below Home, are scaled to the same 0.14 height); on each beat (every 14 frames) one more
// group of the sky's cloud billboards (instance j at beat j % 14 + 1) lies down in a single frame.
import fs from "node:fs";
import { homeShot } from "./_home.mjs";
import { FAR, OFFS } from "./_open.mjs";
import { POPUP } from "../harness/popup.mjs";
const T = JSON.parse(fs.readFileSync(new URL("./_site_table.json", import.meta.url))), HOUR = +(process.env.HOUR || 18.9), FLAT = !process.env.NOFLAT;
const far = FAR.replace(JSON.stringify(OFFS), JSON.stringify(T.offs));
if (far === FAR) throw new Error("OFFS not found in FAR");
const pop = POPUP.split("smoothstep(0.55, 1.0, pg)").join("1.0");
if (pop === POPUP) throw new Error("paper mix not found in POPUP");
const NOFOG = `; for (const g of Object.values(window.__far)) g.traverse((o) => { for (const m of [].concat(o.material || [])) { m.fog = false; m.needsUpdate = true; } });`;
const SET = `${far}${NOFOG}; ${FLAT ? "for (const g of Object.values(window.__far)) { g.scale.y = 0.14; g.traverse((o) => { o.userData.noPop = true; }); }" : ""} ${FLAT ? pop : ""}; window.__popc = [[-4, -18]]; window.__popg = [0];` +
  (process.env.NOSH ? " window.__qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });" : "");
const A = 27 / (203 * 203);
const FR = `{ const TAB = ${JSON.stringify(T.tab)}; const i = Math.round(t * 30), u = Math.max(0, 203 - i), x = i >= 203 ? Math.max(0, 248 - i) : 45 + u - ${A} * u * u, k = Math.min(TAB.length - 2, Math.floor(x)), w = x - k, P = TAB[k], Q = TAB[k + 1], L = (a, b) => a + (b - a) * w; const q = P.quat.map((v, j) => L(v, Q.quat[j])), n = Math.hypot(...q); window.__film.cam = { pos: P.pos.map((v, j) => L(v, Q.pos[j])), quat: q.map((v) => v / n), fov: L(P.fov, Q.fov) };
  ${FLAT ? "window.__popup.set({ centres: window.__popc, radii: [0, 0, 0], grounds: window.__popg, soft: 0.5, ink: 1 });" : ""}
  const cl = window.__qa.scene.getObjectByName("env-clouds"), im = cl && cl.children[0]; if (im && im.isInstancedMesh) { const A = im.instanceMatrix.array; if (!im.userData.m0) im.userData.m0 = A.slice(); const M = im.userData.m0, down = Math.floor(i / 14); A.set(M); for (let j = 0; j < im.count; j++) if (j % 14 < down) for (let e = 4; e < 7; e++) A[j * 16 + e] = M[j * 16 + e] * 0.06; im.instanceMatrix.needsUpdate = true; } }`;
export default homeShot({ id: "cls", frames: 498, preroll: 100000, hours: [HOUR, HOUR], warm: 20, near: 0.3, extraSetup: SET, extraFrame: FR });
