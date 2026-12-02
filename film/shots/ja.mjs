// Opening v4 (owner: no paper look). 558 frames at 30 fps, ONE shot, one table (_dive.mjs), full colour
// from frame 0: the three islands at dawn, the site's passenger jet overtakes the lens as the page rip clears (film frame
// ~223), leads the dive to Home, then climbs away over the airport as the camera lands behind the reader villager,
// follows him 4 s, passes him and runs north up the east lane.
// FILM-ONLY: far islands are frozen mesh copies (_open.mjs FAR); the jet is a flying copy of the parked one (jet.mjs).
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { FAR } from "./_open.mjs";
import { JET } from "../harness/jet.mjs";
import { LETTERS, letterFrames } from "../harness/letters.mjs";
import { TA_TAB, NA, NB, EXTRA, TITLE, BAR, BEAT } from "./_dive.mjs";
const N = 1340, sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), K = +(process.env.TK || 1), fr = (n) => (K > 1 ? Math.floor(n / K) : n);
// Jet offset from the lens in the camera's frame (ahead, right, up), table frames (60 fps).
export const IN = [400, 470], OUT = [585, 720];
const off = (f) => { const a = sm((f - IN[0]) / (IN[1] - IN[0])), o = sm((f - OUT[0]) / (OUT[1] - OUT[0])); return [-14 + 34 * a - 4 * sm((f - 480) / 100) + 150 * o * o, 1.5 * (1 - a) + 70 * o * o, 3.2 - 5 * a + 45 * o]; };
const P = TA_TAB.map((c, f) => { const d = c.target.map((v, i) => v - c.pos[i]), l = Math.hypot(...d), w = d.map((v) => v / l), rl = Math.hypot(w[0], w[2]), r = [-w[2] / rl, 0, w[0] / rl], u = [r[1] * w[2] - r[2] * w[1], r[2] * w[0] - r[0] * w[2], r[0] * w[1] - r[1] * w[0]], o = off(f); return c.pos.map((v, i) => +(v + w[i] * o[0] + r[i] * o[1] + u[i] * o[2]).toFixed(3)); });
const BANK = P.map((_, f) => +(-0.55 * sm((f - OUT[0]) / 60) * (1 - sm((f - OUT[1] + 40) / 40))).toFixed(3));
// Tail (transition #4 out, train-window wipe): the same path as the table, re-timed. From F0 the forward speed eases once
// from VRUN to V1 so the lens stops STOP units short of the last coach's side panel on the last frame, rising to panel height.
export const F0 = 949, V1 = 0.5, LIFT = 0.61;
const G = [F0]; for (let f = F0 + 1; f <= N + 12; f++) { const u = (f - 0.5 - F0) / (N - 1 - F0), v = u >= 1 ? V1 : V1 + (9 - V1) * (1 - sm(u)); G.push(G[G.length - 1] + v / 9); }
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const CAM = (f) => { if (f <= F0) return TA_TAB[f]; const g = Math.min(TA_TAB.length - 1.001, G[Math.min(G.length - 1, f - F0)]), i = Math.floor(g), k = g - i, y = LIFT * sm((f - F0) / (N - 1 - F0)), A = TA_TAB[i], B = TA_TAB[i + 1], pos = mix(A.pos, B.pos, k), target = mix(A.target, B.target, k); pos[1] += y; target[1] += y; return { ...A, pos, target }; };
const kk = (code) => (K > 1 ? code.replace(/Math\.round\(t \* 60\)/g, "Math.round(t * 60) * " + K) : code);
const FRAME = kk(`{ const P = ${JSON.stringify(P)}, B = ${JSON.stringify(BANK)}, i = Math.min(P.length - 9, Math.round(t * 60)), fog = window.__qa.scene.fog; if (fog) { fog.near = 5000; fog.far = 9000; }
  if (i < ${IN[0]} || i > ${OUT[1]}) window.__jet.hide(); else window.__jet.set(P[i], P[i + 8], B[i]); }`);
// Train (transition #3): the island's own lapping train (IslandTrain) on its real track at its real speed. FILM-ONLY: its
// lap phase is set per frame so the engine is at turn UC (just past the lane, x 18.3) on table frame IC and the camera
// runs up to its carriages as the shot ends.
export const ULANE = 0.3476, IC = N - 1;
// Windows: each coach's open side shows a copy of Stanford (FILM-ONLY, clipped to the wedge from the lens through that opening).
const TRAIN = kk(`{ const i = Math.round(t * 60), { tr, R, rail, win, T } = window.__trn, u = ${ULANE} + 2 * rail.coachTurns - (${IC} - i) / 60 / rail.lapSeconds, cam = window.__film.cam, eye = new T.Vector3(...cam.pos);
  tr.children.forEach((car, k) => { const q = R.railPose(u, k * rail.coachTurns, "home"); car.position.set(q.x, rail.height, q.z); car.rotation.y = q.heading; car.matrixAutoUpdate = false; car.updateMatrix();
    if (!k) return; const W = win[k - 1], c = Math.cos(q.heading), s = Math.sin(q.heading), pt = (x, y, z) => new T.Vector3(q.x + x * c + z * s, rail.height + y, q.z - x * s + z * c), sx = pt(0.945, 0, 0).distanceTo(eye) < pt(-0.945, 0, 0).distanceTo(eye) ? 0.945 : -0.945;
    const p = [pt(sx, 1.33, -1.335), pt(sx, 1.33, 1.335), pt(sx, 2.59, 1.335), pt(sx, 2.59, -1.335)], mid = pt(sx, 1.96, 0), inn = eye.clone().add(mid.clone().sub(eye).multiplyScalar(4));
    W.g.visible = i > ${F0}; p.forEach((a, j) => { const pl = W.planes[j].setFromCoplanarPoints(eye, a, p[(j + 1) % 4]); if (pl.distanceToPoint(inn) < 0) pl.negate(); }); }); }`);
// Stanford-in-the-windows: Hoover Tower (Stanford [23, -11.8]) set DIST beyond the track on the lane line, Stanford ground level with Home ground.
export const SKY = "#9cc8ea", WINY = 0, WINGAP = 60;
const SETUP = `${FAR}; ${JET}; { const m = await import("/src/game/core/npcState.ts"); window.__rd = m.activeNpcCrowd("home").find((e) => e.npc.id === "reader"); } home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) window.__film.step(1000 / 30); { const R = await import("/src/game/core/islandRail.ts"), rail = R.railForWorld("home"); let tr = null; window.__qa.scene.traverse((o) => { if (o.type === "Group" && o.children.length === 3 && o.children.every((c) => c.type === "Group" && Math.abs(c.position.y - rail.height) < 1e-6 && Math.hypot(c.position.x, c.position.z) > 5)) tr = o; }); if (!tr) throw new Error("island train not found"); const T = await import("/node_modules/three/build/three.module.js"), src = window.__far.stanford, box = src.userData.box, win = []; if (${process.env.RDLOG ? 1 : 0}) setTimeout(() => { throw new Error("WIN " + JSON.stringify(box)); }, 0); window.__qa.gl.localClippingEnabled = true;
  for (let k = 0; k < 2; k++) { const planes = [0, 1, 2, 3].map(() => new T.Plane(new T.Vector3(0, 1, 0), -1e6)), g = new T.Group(), cache = new Map(), mm = (m) => { if (!cache.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = planes; cache.set(m, c); } return cache.get(m); };
    src.children.forEach((o) => { if ([].concat(o.material).some((m) => !m || m.isShaderMaterial || m.transparent)) return; const mat = Array.isArray(o.material) ? o.material.map(mm) : mm(o.material); let m; if (o.isInstancedMesh) { m = new T.InstancedMesh(o.geometry, mat, o.count); m.instanceMatrix = o.instanceMatrix; if (o.instanceColor) m.instanceColor = o.instanceColor; } else m = new T.Mesh(o.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.frustumCulled = false; g.add(m); });
    const sky = new T.Mesh(new T.PlaneGeometry(6000, 3000), new T.MeshBasicMaterial({ color: "${SKY}", fog: false, clippingPlanes: planes })); sky.position.set(23, 0, box[1] - 30); sky.frustumCulled = false; g.add(sky);
    g.position.set(18.3 - 23, ${WINY}, -44.5 - ${WINGAP} + 11.8); g.visible = false; g.name = "film-window-stanford"; window.__qa.scene.add(g); win.push({ planes, g }); }
  window.__trn = { tr, R, rail, win, T }; } home.skip = false; if (${process.env.RDLOG ? 1 : 0}) { const a = window.__rd.actor; setTimeout(() => { throw new Error("RD0 " + JSON.stringify([a.x, a.z, a.wait, a.waypoint])); }, 0); } ${LETTERS}; window.__letters.add(${JSON.stringify(TITLE)})`;
export default homeShot({ id: "ja", frames: fr(N), preroll: 100000, hours: [6.2, 6.2], warm: 20, near: 0.3, extraSetup: SETUP, extraFrame: flightFrames((f) => CAM(Math.min(N - 1, f * K)), 0, fr(N), K > 1 ? 0 : 10) + FRAME + TRAIN + letterFrames("home", NA + Math.round(2 * BAR), BEAT).replace("t * 60", "t * 60 * " + K) });
