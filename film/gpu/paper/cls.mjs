// cls (paper session, local): the plate behind paper_close, the mirror of ops. Same three islands, locked dusk hour, flown
// on the site's own flight path in REVERSE: output frame i (30 fps) shows table pose 111 - i for i >= 66 (the exact site
// poses the reversed rip was filmed with; the page is healed on frame 111) and 45 + g(66 - i), g(u) = u - a u^2, before.
// 112 frames are needed. FILM-ONLY: warm light points that go out group by group (see LIGHTS).
import fs from "node:fs";
import { homeShot } from "./_home.mjs";
import { FAR, OFFS } from "./_open.mjs";
import { POPUP } from "../harness/popup.mjs";
const T = JSON.parse(fs.readFileSync(new URL("./_site_table.json", import.meta.url))), HOUR = +(process.env.HOUR || 19.2), FLAT = !!process.env.FLAT // FLAT=1 squashes the islands to 0.14 height; off by default: it is invisible from this top-down path and makes coplanar surfaces z-fight (flicker);
// No fly-over plane anywhere on the plate, whatever the ambient clock: its meshes are hidden in each far island before that
// island is copied (the copy skips invisible meshes), and in Home on every sub-frame (the plane's own update shows its
// group again, so the meshes under it are hidden).
const HIDE_PLANE = `qa.scene.traverse((o) => { if (o.name === "wildlife-plane") o.traverse((c) => { c.visible = false; }); });`;
// The horizon cloud ring (env-clouds: 18 huge faint sheets) travels with the app camera, so each far-island copy freezes its
// own ring wherever that camera was during the copy, which depends on load speed: on the GPU at 4K one sheet of Stanford's
// ring lay across the sky below Korea (a faint band, absent from the approved frames). The copies' rings are hidden
// (a 960 scan of ring positions against approved frames 0, 30 and 60 found no position that matches better than no ring);
// Home's own ring follows the film camera and stays. FARCLOUDS=1 keeps the copies' rings.
const RING = process.env.FARCLOUDS ? "" : `; for (const g of Object.values(window.__far)) g.traverse((o) => { if (o.isInstancedMesh && o.material.map && o.material.map.name === "env-clouds") o.visible = false; });`;
const far = FAR.replace(JSON.stringify(OFFS), JSON.stringify(T.offs)).replace("const g = snap();", HIDE_PLANE + " const g = snap();");
if (!far.includes(HIDE_PLANE)) throw new Error("snap() call not found in FAR");
if (far === FAR) throw new Error("OFFS not found in FAR");
const pop = POPUP.split("smoothstep(0.55, 1.0, pg)").join("1.0");
if (pop === POPUP) throw new Error("paper mix not found in POPUP");
const NOFOG = `; for (const g of Object.values(window.__far)) g.traverse((o) => { for (const m of [].concat(o.material || [])) { m.fog = false; m.needsUpdate = true; } });`;
const SET = `${far}${NOFOG}${RING}; ${FLAT ? "for (const g of Object.values(window.__far)) { g.scale.y = 0.14; g.traverse((o) => { o.userData.noPop = true; }); }" : ""} ${FLAT ? pop : ""}; window.__popc = [[-4, -18]]; window.__popg = [0];` +
  (process.env.NOSH ? " window.__qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });" : "");

// FILM-ONLY "the world goes to sleep": small warm light points at the real building centres (homeLayout, stanfordLayout,
// koreaLandmarks) and along Home's high street. Each group is one THREE.Points that is switched off whole, in one frame,
// on a beat: Home's four buildings nearest the plaza and the lane lamps on frame 14, the rest of Home 28, Stanford 42,
// Korea 56. No fades.
const HOME_B = [[4, -11], [-11, -11], [11.5, -25], [0, -25], [-11, -25], [-24, -11], [-4, -38.5], [-24, -25]].sort((a, b) => Math.hypot(a[0] - 5.4, a[1] - 5.8) - Math.hypot(b[0] - 5.4, b[1] - 5.8));
const win = (c) => [c]; // one round glow per building: clusters of five merged into X and plus shapes from above
const LAMPS = [], LANE = []; for (let x = -30; x <= 18; x += 6) LAMPS.push([x, -18]); for (let z = -32; z <= 4; z += 6) LANE.push([-4.5, z]);
const GROUPS = [
  { w: "home", off: 14, pts: HOME_B.slice(0, 4).flatMap(win).concat(LANE) },
  { w: "home", off: 28, pts: HOME_B.slice(4).flatMap(win).concat(LAMPS) },
  { w: "stanford", off: 42, pts: [[5, 14.5], [17, 14.5], [28.5, 14.5], [41, 14.5], [-8, 29], [-8, 42], [-25, 61]].flatMap(win) },
  { w: "korea", off: 56, pts: [[-8, -19.6], [4.5, -19.65], [12, -17], [21, -19.6], [32, -19.6], [43, -19.6], [-35, -30.6], [-22, -19.6], [-40, -14.4], [-18.8, -2.4]].flatMap(win) },
].filter((g) => g.pts.length);
const LIGHTS = `{ const T = await import("/node_modules/three/build/three.module.js"); const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(cv);
  const mat = new T.PointsMaterial({ size: ${+(process.env.LSIZE || 8)}, map: tex, color: 0xffc56e, transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false });
  window.__lights = []; for (const g of ${JSON.stringify(GROUPS)}) { const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(g.pts.flatMap((p) => [p[0], g.w === "home" ? 2 : 14, p[1]]), 3)); const P = new T.Points(geo, g.w === "home" ? mat : (window.__lmf ||= Object.assign(mat.clone(), { depthTest: true })));  /* far islands: depth-tested, so lights hidden behind Home stay hidden */ P.frustumCulled = false; P.renderOrder = 50; P.userData.off = g.off; (g.w === "home" ? window.__qa.scene : window.__far[g.w]).add(P); window.__lights.push(P); } }`;
const A = 16 / (66 * 66); // frames 0-65 cover site poses 95..45, starting at about half the site's pose rate (fast in the world: the path is steep there) and reaching exactly the site's rate where the rip starts
const FR = `{ const TAB = ${JSON.stringify(T.tab)}; const ti = t * 30, i = f, u = Math.max(0, 66 - ti), x = ti >= 66 ? Math.max(0, 111 - ti) : 45 + u - ${A} * u * u, k = Math.min(TAB.length - 2, Math.floor(x)), w = x - k, P = TAB[k], Q = TAB[k + 1], L = (a, b) => a + (b - a) * w; const q = P.quat.map((v, j) => L(v, Q.quat[j])), n = Math.hypot(...q); window.__film.cam = { pos: P.pos.map((v, j) => L(v, Q.pos[j])), quat: q.map((v) => v / n), fov: L(P.fov, Q.fov) };
  ${FLAT ? "window.__popup.set({ centres: window.__popc, radii: [0, 0, 0], grounds: window.__popg, soft: 0.5, ink: 1 });" : ""}
  (window.__plane ||= window.__qa.scene.getObjectByName("wildlife-plane"))?.traverse((c) => { c.visible = false; });
  for (const P of window.__lights) P.visible = ${process.env.LON ? "true" : "i < P.userData.off"}; }`;
// WCLOCK / WCLOCK0 (the 4K master): the game's ambient clock (birds, the fly-over plane, village loops) counts drawn frames, so a
// slower or faster load leaves it somewhere else: the plane flies (or not), and the far-island copies, which are snapshots,
// freeze it in mid-air. WCLOCK0=<s> sets the clock before the far islands are copied, WCLOCK=<s> when the film clock starts
// (omit it to let the clock run on from WCLOCK0). WCLOCK=probe: render.mjs prints both values of a run in its state line.
const WC = process.env.WCLOCK, WC0 = process.env.WCLOCK0, WI = 'const W = await import("/src/game/core/wildlife.ts");';
const WCS0 = WC === "probe" ? `{ ${WI} window.__wclock0 = W.wildlifeClock.seconds; }` : WC0 ? `{ ${WI} window.__wclock0 = W.wildlifeClock.seconds; W.wildlifeClock.seconds = ${+WC0}; window.__film.step(1); window.__film.step(1); }` : "";
const WCS = !WC ? "" : WC === "probe" ? `{ ${WI} window.__wclock = W.wildlifeClock.seconds; }` : `{ ${WI} window.__wclock = W.wildlifeClock.seconds; W.wildlifeClock.seconds = ${+WC}; }`;
export default homeShot({ id: "cls", frames: 498, preroll: 100000, hours: [HOUR, HOUR], warm: 20, near: 0.3, extraSetup: WCS0 + SET + LIGHTS + WCS, extraFrame: FR });
