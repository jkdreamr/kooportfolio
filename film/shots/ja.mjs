// Home sequence (670 delivered frames at 30 fps = 1340 table frames), ONE shot, one camera table (_dive.mjs), one render.
// Rip (composited later over 0-46) opens on the three islands at dawn; a torn scrap of the title page tumbles in from the
// upper left, folds into a paper dart and on beat 6 becomes the site's jet in one frame; the jet leads the dive down its
// own final onto Home's apron, touches down and rolls out as the camera peels to the lane behind the reader villager;
// follow, pass, HOME letters, the departure board flips HOME -> STANFORD, and the island's train sweeps the lens.
// FILM-ONLY (not in the site): far islands are frozen mesh copies (_open.mjs FAR); the flying jet, its gear, the dust,
// the paper scrap, the cloud clumps, the boats, the island labels and the departure board (harness/jet.mjs, props.mjs,
// letters.mjs); the parked jet is cut out of Home's static batch so the flying one is the only one; train speed/phase.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { FAR, OFFS } from "./_open.mjs";
import { JET } from "../harness/jet.mjs";
import { LETTERS, letterFrames } from "../harness/letters.mjs";
import { PROPS } from "../harness/props.mjs";
import { TA_OLD, TA_TAB, R0, R1, VR, laneX, NA, NB, EXTRA, TITLE, BAR, BEAT } from "./_dive.mjs";
const N = 1340, sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), K = +(process.env.TK || 1), fr = (n) => (K > 1 ? Math.floor(n / K) : n);
// Tail: the same path as the table, re-timed. From table frame F0 the speed eases once from 9 to VEND2 (shape power PW
// found so the path ends at GEND: 0.4 m from the last coach's solid side) and the lens rises LIFT to the middle of that
// side (dark floor beam + teal panel, 0.725 m tall). At VEND2 the side only covers the whole frame on the last 3 frames.
export const F0 = 949, LIFT = 0.4625, VEND2 = 2.2, GEND = 1147 + (43.055 - 41.9445) / 0.15;
const run = (PW) => { const G = [F0]; for (let f = F0 + 1; f <= N + 12; f++) { const u = Math.min(1, (f - 0.5 - F0) / (N - 1 - F0)), v = VEND2 + (9 - VEND2) * Math.pow(1 - sm(u), PW); G.push(G[G.length - 1] + v / 9); } return G; };
let lo = 0.2, hi = 30; for (let n = 0; n < 60; n++) { const m = (lo + hi) / 2; if (run(m)[N - 1 - F0] > GEND) lo = m; else hi = m; }
export const PW = (lo + hi) / 2; const G = run(PW);
const CLOSE = 0.12; // last 14 delivered frames only: nearer the coach so its side covers the whole frame for the last three (0.2 put the panel through the near plane on the last frame)
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const CAM = (f) => { if (f <= F0) return TA_TAB[f]; const g = Math.min(TA_TAB.length - 1.001, G[Math.min(G.length - 1, f - F0)]), i = Math.floor(g), k = g - i, y = LIFT * sm((f - F0) / (N - 1 - F0)), A = TA_TAB[i], B = TA_TAB[i + 1], pos = mix(A.pos, B.pos, k), target = mix(A.target, B.target, k); pos[1] += y; target[1] += y; { const e = CLOSE * sm((f - (N - 29)) / 21), d = target.map((v, n) => v - pos[n]), l = Math.hypot(...d); for (let n = 0; n < 3; n++) { pos[n] += (d[n] / l) * e; target[n] += (d[n] / l) * e; } } return { ...A, pos, target, ...(f >= N - 12 ? { near: 0.02 } : {}) }; }; // near plane pulled in under the coach side so the tilted panel is not clipped
// ---- Jet (world-space path, table frames). SWAP: the dart becomes the jet. Until LEAVE it flies the camera's own path
// LEAD(f) table frames ahead of the lens (pulling away, then being caught) with a slow weave; then its own curve onto the
// site jet's final (x = 31 heading south), wheels down at TD on the apron, rolling out to a stop.
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, s) => a.map((v) => v * s), nrm = (a) => mul(a, 1 / Math.hypot(...a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const SCRAP = 80, FOLDED = 128, SWAP = 168, LEAVE = 545, TD = 575, STOP = 640, JEND = 700;
// distance (m) the jet keeps ahead of the lens along the camera's own path: 16 at the swap, out to 38, back to 30, then away to the runway
const gap = (f) => 16 + 8 * sm((f - SWAP) / 150) + 26 * sm((f - 440) / 100), weave = (f) => 6 * Math.sin((2 * Math.PI * (f - SWAP)) / 250) * (1 - sm((f - 440) / 100));
const camPos = (x) => { const i = Math.max(0, Math.min(TA_TAB.length - 2, Math.floor(x))), k = x - i; return mix(TA_TAB[i].pos, TA_TAB[i + 1].pos, k); };
const camOld = (x) => { const i = Math.max(0, Math.min(TA_OLD.length - 2, Math.floor(x))), k = x - i; return mix(TA_OLD[i].pos, TA_OLD[i + 1].pos, k); }; // clouds stay where frames 0-47 already show them
const ahead = (f) => { const p0 = camPos(f), want = gap(f); let lo = f, hi = f + 300; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (Math.hypot(...sub(camPos(m), p0)) < want) lo = m; else hi = m; } return lo; };
const flyAt = (f) => { const x = ahead(f), p = camPos(x), d = nrm(sub(camPos(x + 4), camPos(x - 4))), side = nrm(cross(d, [0, 1, 0])); return add(add(p, mul(side, weave(f))), [0, -2.5, 0]); };
const KEYS = []; for (let f = SWAP - 24; f <= LEAVE; f += 12) KEYS.push([f, flyAt(f)]); if (KEYS[KEYS.length - 1][0] !== LEAVE) KEYS.push([LEAVE, flyAt(LEAVE)]);
KEYS.push([562, [32.3, 6.5, 18]], [TD, [31, 1.2, 7]], [590, [31, 1.2, 0.2]], [608, [31, 1.2, -3.6]], [625, [31, 1.2, -5.1]], [STOP, [31, 1.2, -5.5]], [JEND + 20, [31, 1.2, -5.5]]);
const pch = (xs, ys) => { const n = xs.length, d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; }; };
const jc = [0, 1, 2].map((k) => pch(KEYS.map((q) => q[0]), KEYS.map((q) => q[1][k])));
export const JPOS = (f) => jc.map((c) => c(f));
// Scrap: enters from beyond the upper-left frame edge 14 m out in the lens's frame, tumbling, folds on its creases over
// SCRAP..FOLDED (24 delivered frames), and as a dart flies out to the jet's path, where it is at SWAP.
const basis = (f) => { const c = TA_TAB[Math.round(f)], fw = nrm(sub(c.target, c.pos)), rt = nrm(cross(fw, [0, 1, 0])), up = cross(rt, fw); return { c, fw, rt, up }; };
const rel = (f) => { const a = sm((f - SCRAP) / (FOLDED - SCRAP)), { fw, rt, up } = basis(f), o = [-17 + 13.5 * a, 10 - 7.5 * a, 14 + 6 * a]; return add(add(add(camPos(f), mul(rt, o[0])), mul(up, o[1])), mul(fw, o[2])); };
const scrapPos = (f) => mix(rel(f), JPOS(f), sm((f - (FOLDED - 16)) / (SWAP - FOLDED + 16)));
const J0 = SCRAP, JT = []; let last = [0, 0, -1];
for (let f = J0; f <= JEND; f++) { const p = f < SWAP ? scrapPos(f) : JPOS(f), q = f + 6 < SWAP ? scrapPos(f + 6) : JPOS(f + 6), d = sub(q, p); if (Math.hypot(...d) > 0.02) last = nrm(d); if (f >= TD) last = nrm([last[0], 0, last[2]]);
  const side = (g) => { const a = JPOS(g - 10), b = JPOS(g), c = JPOS(g + 10), u = nrm(sub(b, a)), v = nrm(sub(c, b)); return u[0] * v[2] - u[2] * v[0]; };
  JT.push([...p.map((v) => +v.toFixed(3)), ...last.map((v) => +v.toFixed(4)), f < SWAP || f > LEAVE + 20 ? 0 : +Math.max(-0.6, Math.min(0.6, 9 * side(f) * (1 - sm((f - LEAVE + 20) / 40)))).toFixed(3)]); }
// Clouds: clumps fixed in the world beside the path of the wide push, so they swell and pass the frame edges.
const CLOUDS = []; for (let k = 0; k < 9; k++) { const f = 110 + k * 44, { rt, up } = basis(Math.min(f, 470)), s = k % 2 ? 1 : -1, r = 4.5 + (k * 5) % 4; CLOUDS.push([...add(add(camOld(f), mul(rt, s * (30 + (k * 7) % 13))), mul(up, k % 3 === 1 ? -14 : 9 + (k * 5) % 9)).map((v) => +v.toFixed(1)), r]); }
// Island labels (hard on, one per beat) and their fold-down as the dive starts; the board's flip; all on beats.
const beatF = (k) => 2 * Math.round(k * BEAT / 2);
export const LABEL = { home: beatF(7), stanford: beatF(8), korea: beatF(9) }, LABEL_OFF = beatF(18), FLIP = beatF(42), BOARD = [20.5, 0, -40.5];
export const UEND = 0.3880853404285349, IC = N - 2, VF = 6.2, TB = +(process.env.TB || 0);
const kk = (code) => code.replace(/\bXT\b/g, "(" + TB + " + t * 60 * " + K + ")");
// Followed villager (FILM-ONLY): the site's reader villager, driven instead of simulated from table frame V0 to V1 so he
// RUNS north up the lane 2.5 m ahead of the lens (the site walks him at 1.35 m/s), slows to a walk and drifts left for the pass.
const V0 = 440, V1 = 1010, VT = (() => { const cz = (x) => TA_TAB[x].pos[2]; let X1 = R0; while ((cz(X1) - cz(X1 + 1)) * 60 > 4.0 || X1 < 600) X1++; const o = [];
  for (let x = V0; x <= V1; x++) { const z = x < X1 ? Math.min(9, cz(X1) - 2.5 + (VR * (X1 - x)) / 60) : x <= R1 ? cz(x) - 2.5 : cz(R1) - 2.5 - (1.25 * (x - R1)) / 60, k = (x - R1) / 70, e = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); o.push([+(laneX(z) - 0.75 * e).toFixed(3), +z.toFixed(3)]); } return o; })();
// Street crowd (FILM-ONLY placement): six more of Home's own villagers, driven like the reader so they come down the lane
// toward the lens on alternating sides, one passing every 18 delivered frames. [pass table frame, side offset m, speed m/s].
const CROWD = [[690, -1.15, 1.35], [726, 1.3, 3.6], [762, -1.2, 1.35], [798, 1.25, 1.5], [834, -1.25, 3.4], [895, 1.75, 1.35]].map(([P, dx, v]) => { const o = [];
  for (let x = V0; x <= V1; x++) { const z = Math.min(10, TA_TAB[P].pos[2] - (v * (P - x)) / 60); /* walking south, the way they face */ o.push([+(laneX(Math.min(z, 2.5)) + dx).toFixed(3), +z.toFixed(3)]); } return o; });
const FRAME = kk(`{ const JT = ${JSON.stringify(JT)}, x = XT, fog = window.__qa.scene.fog, sm = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v)); if (fog) { fog.near = 5000; fog.far = 9000; }
  const jet = window.__jet, scrap = window.__scrap, gear = window.__gear;
  if (x < ${J0}) { jet.hide(); scrap.hide(); } else { const g = Math.min(JT.length - 1.001, x - ${J0}), i = Math.floor(g), k = g - i, A = JT[i], B = JT[i + 1], q = A.map((v, n) => v + (B[n] - v) * k), p = [q[0], q[1], q[2]], aim = [q[0] + q[3] * 50, q[1] + q[4] * 50, q[2] + q[5] * 50];
    const a = (x - ${SCRAP}) / ${FOLDED - SCRAP}, m = (x - ${SWAP - 14}) / 44; /* dart -> jet over 22 delivered frames: the jet grows out of the dart in paper white while the paper wings draw in, then its colours come up */
    if (m < 1) { scrap.set(p, aim, 5.2 * (1 - sm(a)), Math.min(1, a)); const s = 1 - sm((m - 0.3) / 0.7); scrap.rig.scale.set(s, s, 1 - 0.35 * sm((m - 0.3) / 0.7)); } else scrap.hide();
    if (m > 0) { jet.set(p, aim, q[6]); jet.rig.scale.setScalar(m < 1 ? 0.12 + 0.88 * sm(m / 0.85) : 1); gear.down((x - 470) / 50); gear.flash(1 - sm((x - ${SWAP + 14}) / 56)); } else jet.hide(); }
  { const CT = ${JSON.stringify(CROWD)}; if (x >= ${V0} && x <= ${V1}) CT.forEach((T, n) => { const a = window.__crowd[n]; if (!a) return; const g = Math.min(T.length - 1.001, x - ${V0}), i = Math.floor(g), k = g - i; a.x = T[i][0] + (T[i + 1][0] - T[i][0]) * k; a.z = T[i][1] + (T[i + 1][1] - T[i][1]) * k; a.heading = 0; a.moving = true; a.wait = 9; a.stopIndex = null; a.seat = null; a.pose = "stand"; a.path = []; }); }
  { const VT = ${JSON.stringify(VT)}, a = window.__rd.actor; if (x >= ${V0} && x <= ${V1}) { const g = Math.min(VT.length - 1.001, x - ${V0}), i = Math.floor(g), k = g - i; a.x = VT[i][0] + (VT[i + 1][0] - VT[i][0]) * k; a.z = VT[i][1] + (VT[i + 1][1] - VT[i][1]) * k; a.heading = Math.PI; a.moving = true; a.wait = 9; a.stopIndex = null; a.seat = null; a.pose = "stand"; a.path = []; } }
  window.__dust.at([31, 0.45, 6.4], (x - ${TD}) / 44);
  for (const [id, on] of ${JSON.stringify(Object.entries(LABEL))}) { const L = window.__letters.all["at-" + id], k = sm((x - ${LABEL_OFF}) / 24); L.root.visible = x >= on && k < 1; for (const h of L.hinges) { h.visible = true; h.rotation.x = -(Math.PI / 2) * k; } }
  for (const g of Object.values(window.__far)) { const tr = g.userData.train; if (!tr) continue; const R = window.__trn.R, rail = R.railForWorld(tr.w), u = 0.2 + (x * ${VF}) / 60 / (5.5 / rail.coachTurns); tr.cars.forEach((car, k) => { const q = R.railPose(u, k * rail.coachTurns, tr.w); car.position.set(q.x, rail.height, q.z); car.rotation.y = q.heading; }); }
  window.__board.set((x - ${FLIP}) / 26); }`);
// Train (transition #3): the island's own lapping train (IslandTrain) on its real track at its real speed. FILM-ONLY: its
// lap phase is set per frame so the engine is at turn UC (just past the lane, x 18.3) on table frame IC and the camera
// runs up to its carriages as the shot ends.
// Train: the island's own train on its real track. FILM-ONLY: it runs at VF (6.2 m/s = 240 px per delivered frame at 0.5 m
// through the 50 deg lens; the site's train does 2.1) and its lap phase is set so the last coach's centre is on the lens axis
// (x = 18.3) on the last frame; its solid lower side (teal panel 3.5 m long over the dark floor beam) then covers the frame.
const RDL = process.env.RDLOG ? kk(`{ const x = XT; if (Math.round(x) % 40 === 0) { const a = window.__rd.actor, c = window.__qa.camera.position; setTimeout(() => { throw new Error("RD " + Math.round(x) + " " + JSON.stringify([a.x, a.z, a.wait, a.waypoint, c.x, c.z].map((v) => +(+v).toFixed(2)))); }, 0); } }`) : "";
const TRAIN = kk(`{ const i = XT, { tr, R, rail } = window.__trn, L = 5.5 / rail.coachTurns, u = ${UEND} - ((${IC} - i) * ${VF}) / 60 / L;
  tr.children.forEach((car, k) => { const q = R.railPose(u, k * rail.coachTurns, "home"); car.position.set(q.x, rail.height, q.z); car.rotation.y = q.heading; car.matrixAutoUpdate = false; car.updateMatrix(); }); }`);
const SETUP = `${FAR}; ${JET}; { const m = await import("/src/game/core/npcState.ts"); window.__rd = m.activeNpcCrowd("home").find((e) => e.npc.id === "reader"); window.__crowd = m.activeNpcCrowd("home").filter((e) => e.npc.id !== "reader").slice(0, 6).map((e) => e.actor); const wl = await import("/src/game/core/wildlife.ts"), dg = wl.HOME_ANIMALS.find((q) => q.kind === "dog"); dg.route.splice(0, 9, [20.3, -2.5], [20.3, -9.5], [19.9, -9.5], [19.9, -2.5]); /* the garden dog trots the lane verge instead */ } home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) window.__film.step(1000 / 30); { const R = await import("/src/game/core/islandRail.ts"), rail = R.railForWorld("home"); let tr = null; window.__qa.scene.traverse((o) => { if (o.type === "Group" && o.children.length === 3 && o.children.every((c) => c.type === "Group" && Math.abs(c.position.y - rail.height) < 1e-6 && Math.hypot(c.position.x, c.position.z) > 5)) tr = o; }); if (!tr) throw new Error("island train not found"); window.__trn = { tr, R, rail }; } home.skip = false; if (${process.env.RDLOG ? 1 : 0}) { const a = window.__rd.actor; setTimeout(() => { throw new Error("RD0 " + JSON.stringify([a.x, a.z, a.wait, a.waypoint])); }, 0); } ${LETTERS}; window.__letters.add(${JSON.stringify(TITLE)}); ${PROPS};
  { const T = await import("/node_modules/three/build/three.module.js"), far = window.__far, cams = ${JSON.stringify(TA_TAB[0].pos)}, C = { home: [-6, -18, 42, 32] }; for (const [w, o] of Object.entries(${JSON.stringify(OFFS)})) { const b = far[w].userData.box; C[w] = [(b[0] + b[2]) / 2 + o[0], (b[1] + b[3]) / 2 + o[2], (b[2] - b[0]) / 2, (b[3] - b[1]) / 2]; }
    for (const [w, text] of [["home", "HOME"], ["stanford", "STANFORD"], ["korea", "SEOUL"]]) { const c = C[w]; { const dx = cams[0] - c[0], dz = cams[2] - c[1], l = Math.hypot(dx, dz), far = w !== "home"; window.__letters.add({ id: "at-" + w, text, at: [c[0] + (dx / l) * (far ? 30 : 0), far ? 2 : 0, c[1] + (dz / l) * (far ? 30 : 0)], heading: Math.atan2(dx, dz), height: 10 }); } const L = window.__letters.all["at-" + w]; L.root.visible = false; }
    window.__clouds.add(${JSON.stringify(CLOUDS)});
    { /* Lawn tufts: the site re-picks them around the point the camera looks at on the ground and drops them all once the camera levels out (the blink at 318/319). FILM-ONLY: from delivered frame GZ the tuft set and its fade centre are held as they were, so they stay on the lawn and leave frame with it. */
      const G = await import("/src/game/world/env/Grass.tsx"), ms = []; window.__qa.scene.traverse((o) => { if (o.isInstancedMesh && o.material === G.grassMaterialShared) ms.push(o); }); if (!ms.length) throw new Error("grass meshes not found");
      const keep = ms.map(() => ({ n: -1, m: null, c: null })), U = G.grassUniforms, fo = U.uGrassFocus.value.clone(), lo = U.uGrassLod.value.clone(); let held = false;
      window.__film.pre = () => { const f = window.__df ?? 0;
        if (f < ${process.env.GZ ?? 312}) { if (window.__film.blind) return; held = true; fo.copy(U.uGrassFocus.value); lo.copy(U.uGrassLod.value); ms.forEach((m, i) => { const k = keep[i]; k.n = m.count; k.m = m.instanceMatrix.array.slice(0, m.count * 16); k.c = m.instanceColor ? m.instanceColor.array.slice(0, m.count * 3) : null; }); return; }
        if (!held) return; U.uGrassFocus.value.copy(fo); U.uGrassLod.value.copy(lo);
        ms.forEach((m, i) => { const k = keep[i]; m.instanceMatrix.array.set(k.m); m.count = k.n; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k.n * 16); m.instanceMatrix.needsUpdate = true; if (k.c) { m.instanceColor.array.set(k.c); m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, k.n * 3); m.instanceColor.needsUpdate = true; } }); }; }
    window.__board.place(${JSON.stringify(BOARD)}, 0);
    const root = window.__qa.scene.getObjectByName("hub-root"), v = new T.Vector3(), B = [22.4, 0.45, -12.6, 31.6, 4.4, -3.4]; let cut = 0; root.updateMatrixWorld(true);
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.frustumCulled === false || !o.geometry || !o.geometry.attributes.position || o.geometry.attributes.position.usage !== 35044) return; /* static scenery only: never the villager rigs */ const g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, at = (j) => (I ? I.getX(j) : j), inside = (j) => { v.fromBufferAttribute(P, at(j)).applyMatrix4(o.matrixWorld); return v.x > B[0] && v.x < B[3] && v.y > B[1] && v.y < B[4] && v.z > B[2] && v.z < B[5]; }; let hit = 0;
      for (let j = 0; j + 2 < n; j += 3) if (inside(j) && inside(j + 1) && inside(j + 2)) { hit++; if (I) { I.setX(j + 1, I.getX(j)); I.setX(j + 2, I.getX(j)); } else { v.fromBufferAttribute(P, j); P.setXYZ(j + 1, v.x, v.y, v.z); P.setXYZ(j + 2, v.x, v.y, v.z); } } if (hit) { cut += hit; (I || P).needsUpdate = true; } });
    for (const nm of ["wildlife-plane"]) { const o = window.__qa.scene.getObjectByName(nm); if (o) o.parent.remove(o); }
    if (${process.env.DIAG ? 1 : 0}) setTimeout(() => { throw new Error("DIAG " + JSON.stringify({ cut, C, rail: window.__trn.rail.height })); }, 0); }`;
export default homeShot({ id: "ja", frames: fr(N - TB), preroll: 100000, hours: [6.2, 6.2], warm: 20, near: 0.2, extraSetup: SETUP, extraFrame: "window.__df = f; " + flightFrames((f) => CAM(Math.min(N - 1, TB + f * K)), 0, fr(N - TB), K > 1 ? 0 : 10) + FRAME + TRAIN + RDL + letterFrames("home", NA + Math.round(2 * BAR), BEAT).replace("t * 60", "(" + TB + " + t * 60 * " + K + ")") });
