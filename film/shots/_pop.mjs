// Pop-up book proof (film/POPUP.md), film bars 0-10 = 558 frames at 30 fps. Tables are 60 fps.
// pa (bars 0-6, 335 frames): one straight descent toward Home with all three islands in frame, lying flat and white.
//    On the bar-2 downbeat (frame 112) a wave fires from the centre of each island and reaches the rims by bar 3.
//    Its first 223 frames are the plate under the page rip. One ease only (speed falls once), pitch one-way.
// pb (bars 6-10, 223 frames): the main street westward at constant speed; the standing world's edge jumps ahead of the
//    camera on every beat; HOME stands up on the station lawn from the bar-8 downbeat and the camera flies through it.
// FILM-ONLY: the far islands are frozen mesh copies placed beside Home (_open.mjs FAR); their layout is invented.
import { steady, check } from "../harness/steady.mjs";
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { FAR, OFFS } from "./_open.mjs";
import { POPUP, aheadRadius, popFrames, beatSteps } from "../harness/popup.mjs";
import { LETTERS, letterFrames } from "../harness/letters.mjs";
export const BEAT = 27.905, BAR = 4 * BEAT, NA = 670, NB = 446, FOV = 50;
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// pa camera: one path. Phase 1 (frames 0-223): the distance left to the rim shrinks 10% per second (slow, the wave runs).
// Phase 2 (223-335): one swell of speed down to the east lane, then a flare to walking pace VEND heading north at eye
// height, which is the pose pb starts from (2.5 units behind the reader villager at the start of his leg).
export const VEND = 1.21, VRUN = 9, PASS = 18.3, FOLLOW = 240, RAMP = 90, D0 = 560, EYE = 1.5, LANE = 17.4, ZEND = -7.4, T1 = 446 / 60, TA = NA / 60;
const AIM = [24, 8, 24], DIR = [0.446, 0.655, 0.611], WAY = [AIM.map((v, i) => v + DIR[i] * D0), AIM, [18.8, 3.4, 11], [18.5, 3.0, -4.2], [LANE, EYE, ZEND], [LANE, EYE, ZEND - (VEND * FOLLOW) / 60], [PASS, EYE, -18.3], [PASS, EYE, -36], [PASS, EYE, -80]];
const L = WAY.slice(0, -1).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), LN = WAY.slice(0, 4).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), L1 = D0 * (1 - Math.exp(-0.1 * T1)), V1 = 0.1 * D0 * Math.exp(-0.1 * T1);
const shape = (a) => (t) => { if (t <= T1) return 0.1 * D0 * Math.exp(-0.1 * t); const x = (t - T1) / (TA - T1), k = sm((x - 0.42) / 0.46); return (V1 + a * sm(x / 0.5)) * (1 - k) + VEND * k; };
const dist = (v) => { let s = 0; for (let f = 0; f < NA; f++) s += v((f + 0.5) / 60) / 60; return s; };
let lo = 0, hi = 400; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (dist(shape(m)) < LN) lo = m; else hi = m; }
export const VPEAK = V1 + lo, speed = shape(lo);
const PAD = 45, W2 = [WAY[0].map((v, i) => v + DIR[i] * (speed(0) * PAD) / 60), ...WAY.slice(1)], L2 = L + (speed(0) * PAD) / 60, M = NA + NB + 12 + 2 * PAD, cum = [0];
for (let f = 1; f <= M; f++) cum.push(cum[f - 1] + (f <= PAD ? speed(0) : f - PAD > NA ? VEND + (VRUN - VEND) * sm((f - PAD - NA - FOLLOW) / RAMP) : speed((f - 0.5 - PAD) / 60)) / 60);
// While the wave runs the lens is held on the middle of the three islands (LOOK); it swings onto the path ahead during the swell.
// From table frame F0 the heading and pitch ease once (smoothstep) to level due north by F1.
export const LOOK = [-48, 0, -62], F0 = 480, F1 = 665;
export const TA_TAB = steady(W2, { frames: M, fov: FOV, ahead: 10, smooth: 0.5, handles: 0, ease: (u) => cum[Math.round(u * M)] / L2 }).slice(PAD, PAD + NA + NB + 13).map((c, f, all) => { const ang = (g) => { const q = LOOK.map((v, i) => v - all[g].pos[i]); return [Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2]))]; };
  const [y, p] = f <= F0 ? ang(f) : ang(F0).map((v) => v * (1 - sm((f - F0) / (F1 - F0)))); return { ...c, target: [c.pos[0] + 10 * Math.sin(y) * Math.cos(p), c.pos[1] + 10 * Math.sin(p), c.pos[2] - 10 * Math.cos(y) * Math.cos(p)] }; });
export const LINT_A = check(TA_TAB, 60, {}, "pa");
// Wave: Home's centre stands on the bar-2 downbeat (table frame 223) and steps out one ring per beat; Stanford starts one
// beat later, Korea two; every rim is reached inside bar 3's last beat (frame 223 of the film). Ink follows half a beat behind.
// Stanford and Korea share one outline: centre (0, 22), radii about 85 (src/shared/world-bounds.ts); Home is about 42.
export const HOME_C = [-6, -18], FAR_C = [OFFS.stanford, OFFS.korea].map((o) => [o[0], o[2] + 22]), W0 = Math.round(2 * BAR);
const rings = (rim, n) => Array.from({ length: n }, (_, i) => +((rim * (i + 1)) / n).toFixed(2)), late = (R, d) => R.map((_, f) => R[Math.max(0, f - d)]);
export const RIMS = [54, 100, 100], NR = [8, 7, 6], R_A = RIMS.map((rim, k) => beatSteps(NA + 12, rings(rim, NR[k]), { from: W0 + k * BEAT }));
// Ink (owner: set at once, no fade): PER OBJECT. Each ring of ink follows its ring of height half a beat later as a hard
// step; a piece of geometry takes its colour whole in the frame the ink radius reaches its centre (popup.mjs aPopC).
// INK_A[k] = table frame at which island k is fully inked (its drop shadow goes then). The sky flips on frame 112 (W0).
export const RI_A = RIMS.map((rim, k) => beatSteps(NA + 12, rings(rim, NR[k]), { from: W0 + k * BEAT + 14, ease: 1 })), INK_A = NR.map((n, k) => 2 * Math.ceil((W0 + (k + n - 1) * BEAT + 15) / 2));
const K = +(process.env.TK || 1), fr = (n) => (K > 1 ? Math.floor(n / K) : n), tab = (T) => flightFrames((f) => T[Math.min(T.length - 1, f * K)], 0, fr(N), K > 1 ? 0 : 10), kk = (code) => (K > 1 ? code.replace(/Math\.round\(t \* 60\)/g, "Math.round(t * 60) * " + K).replace("(t * 60 - ", "(t * 60 * " + K + " - ") : code);
// In the last beat both radii also run out to 450 so the outlying rocks and islets stand and ink with the rims.
// FILM-ONLY PROPS in pa: a soft grey drop shadow under each flat island (it fades out as that island takes colour), and the
// scene fog pushed out of range, so the two copied islands are not hazed pink while Home is clear.
const SHADOWS = `{ const T = await import("/node_modules/three/build/three.module.js"); const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, "rgba(30,29,27,1)"); gr.addColorStop(0.75, "rgba(30,29,27,0.55)"); gr.addColorStop(1, "rgba(30,29,27,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(c); window.__popSh = ${JSON.stringify([[HOME_C, 58, 46], [FAR_C[0], 108, 104], [FAR_C[1], 108, 104]])}.map(([p, rx, rz]) => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.scale.set(rx * 1.25, rz * 1.25, 1); m.position.set(p[0] - 14, -34, p[1] + 16); m.renderOrder = -5; m.userData.noPop = true; m.name = "film-pop-shadow"; window.__qa.scene.add(m); return m; }); }`;
const SETUP_A = `${FAR}; ${POPUP}; ${SHADOWS}`;
const FRAME_A = `{ const RA = ${JSON.stringify(R_A)}, RI = ${JSON.stringify(RI_A)}, INK = ${JSON.stringify(INK_A)}, RIM = ${JSON.stringify(RIMS)}, i = Math.min(RA[0].length - 1, Math.round(t * 60)), fog = window.__qa.scene.fog; if (fog) { fog.near = 5000; fog.far = 9000; }
  const end = Math.min(1, Math.max(0, (i - ${Math.round(W0 + 7 * BEAT)}) / ${Math.round(BEAT)})), all = i >= Math.max(...INK);
  window.__popSh.forEach((m, k) => { m.visible = i < INK[k]; });
  window.__popup.set({ centres: ${JSON.stringify([HOME_C, ...FAR_C])}, radii: RA.map((r) => r[i] + 450 * end * end), inkRadii: RI.map((r, k) => (i >= INK[k] ? 1e5 : r[i])), skyRadii: RI.map((r, k) => (r[i] > 0 ? RIM[k] : 0)), soft: 7, flat: 0.1, sky: 1.25, ink: all ? 1 : 0, skyInk: i >= ${W0} ? 1 : 0, hole: ${JSON.stringify({ centre: [24, -38], radius: 9.5, from: [19, -8], r: 0 })} }); }`;
// ONE shot, one table, one render run for the whole proof (pa.mjs): the descent lands 2.5 units behind the reader villager
// as he starts his leg north up the east lane (EXTRA s of pre-run put him there on film frame 335), follows him for 4 s at
// his pace, then slides 2.2 units east and runs on at VRUN past him, through HOME and out toward the north rim.
// Street part (owner/Director): full colour, HEIGHT ONLY. On the bar-5 downbeat (table frame FOLD, during the dive) Home
// beyond PR0 of PC lies flat again in one frame; from bar 6 that radius steps out PSTEP per beat. Far islands stay up.
export const N = NA + NB, EXTRA = 17.5, HOLE = { centre: [24, -38], radius: 9.5, from: [19, -8] }, PR0 = 20, PSTEP = 4;
export const R_B = beatSteps(N + 12, Array.from({ length: 8 }, (_, k) => PR0 + PSTEP * (k + 1)), { from: NA + Math.round(BAR), r0: PR0 });
export const TITLE = { id: "home", text: "HOME", at: [PASS, 0, -33], heading: 0, height: 3, gap: 2.6, gapAfter: 1 };
const FRAME_B = `{ const RB = ${JSON.stringify(R_B)}, i = Math.min(RB.length - 1, Math.round(t * 60)); if (i >= ${Math.max(...INK_A)} + 2) { window.__popSh.forEach((m) => { m.visible = false; });
  window.__popup.set({ centres: ${JSON.stringify([HOME_C, ...FAR_C])}, radii: [500, 500, 500], soft: 5, flat: 0.06, paper: 0, ink: 1, hole: { ...${JSON.stringify(HOLE)}, r: RB[i] } }); } }`;
const SETUP_B = `{ const m = await import("/src/game/core/npcState.ts"); window.__rd = m.activeNpcCrowd("home").find((e) => e.npc.id === "reader"); } home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) window.__film.step(1000 / 30); home.skip = false; ${LETTERS}; window.__letters.add(${JSON.stringify(TITLE)})`;
export const pa = homeShot({ id: "pa", frames: fr(N), preroll: 100000, hours: [6.2, 6.2], warm: 20, near: 0.3, extraSetup: SETUP_A + "; " + SETUP_B, extraFrame: tab(TA_TAB) + kk(FRAME_A) + kk(FRAME_B) + (process.env.RDLOG ? kk(`{ const i = Math.round(t * 60); if (i % 36 === 0) { const a = window.__rd.actor, c = window.__film.cam.pos; setTimeout(() => { throw new Error("RD " + i + " " + a.x.toFixed(2) + " " + a.z.toFixed(2) + " cam " + c[2].toFixed(2) + " wait " + a.wait.toFixed(1) + " way " + a.waypoint + " pl " + window.__qa.runtime.x.toFixed(1) + "," + window.__qa.runtime.z.toFixed(1) + " act " + window.__qa.runtime.active + " panel " + window.__qa.game.getState().panel + " paused " + window.__qa.game.getState().paused + " world " + window.__qa.game.getState().world); }, 0); } }`) : "") + kk(letterFrames("home", NA + Math.round(2 * BAR), BEAT)) });
