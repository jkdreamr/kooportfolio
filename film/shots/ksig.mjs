// ksig (bars 28-32, 223 frames at 30 fps = 446 at 60; one bar = 111.6). ONE shot, no cut:
//  f0-40    Inside the red pong cup looking straight up (the IN half of transition 7: the golf hole's dark is the
//           inside of the cup): the ball drops in past the lens, three faces lean over the mouth, the lens rises.
//  f24-104  As the lens reaches the rim it pitches one way from straight up to level (never back) while it keeps
//           rising to head height and starts forward, so the party comes up over the cup's rim between the faces.
//  f140-356 The same straight head-height line at constant speed through the packed party, between the sofa and the
//           card table, over the half wall and across the front lounge. The paper letters KAPPA over SIGMA stand up
//           over the front lounge one per sixteenth, the last landing on the bar-3 downbeat; the lens passes under them.
//  f356-446 Out through the house's exit arch into the open air (transition 8). The jet comes over from behind going
//           the same way; the lens pitches up once (never back) and climbs along its own line of sight after it. On
//           beat 14 (f392), with the jet's belly over the lens, the sky steps from night to day in one frame; the last
//           frames are the jet climbing away on the day sky. No strobes and no full-frame flashes anywhere.
// The heading never changes (the vertical plane of the run line); the path is one arc in that plane, from straight up
// to straight ahead.
// Film-only (lib/ksig.mjs): ceiling and walls on the cut-away sides, the island shown outside the arch, the crowd
// (the engine's own villager models), the ball, the inside of the cup, the cups in hands, the party light, the letters.
import { check } from "../harness/steady.mjs";
import { LETTERS, RISE } from "../harness/letters.mjs";
import { BEAT, frameFn, setupFn, stanfordNight, CLOSE_PARTY_ROOM, PARTY, JET } from "./lib/ksig.mjs";
const frames = 446, EYE = 2.05; // head height of the crowd (people stand 2.35 tall beside this room's furniture)
const BAR3 = Math.round(8 * BEAT), BAR4 = Math.round(12 * BEAT); // 223, 335
const TGT = [6, 1.86, 4.5]; // rim of the front cup on the pong table
const C0 = [-8.4, EYE, -17], C1 = [-0.995, EYE, 15]; // by the bar -> in front of the exit arch; the line runs between the sofa and the card table
const unit = (a, b) => { const v = b.map((x, k) => x - a[k]), n = Math.hypot(...v); return v.map((x) => x / n); };
const dC = unit(C0, C1), table = [], rig = [];
const CUP = [C0[0] + 0.2 * dC[0], +(process.env.KSIG_RIM ?? 1.6), C0[2] + 0.2 * dC[2]]; // rim of the cup the lens is in, on the run line (see lib/ksig.mjs)
// Rise: constant 0.0113 m/frame from 0.45 under the rim (reached at f40), easing to a stop at head height. Forward:
// none until GO, then one constant acceleration to the run's speed at FULL; from there the lens is 1.25 m behind where
// the old cut-in run was at the same frame. Pitch: 90 -> 0 between TILT and LEVEL.
const RISE_V = 0.95 / 84, GO = 60, FULL = 140, TILT = 24, LEVEL = 104, RUN_V = 0.137, UP0 = 362, UP1 = 410, UP = (+(process.env.KSIG_UP ?? 45) * Math.PI) / 180, DAY = Math.round(14 * BEAT) + 1, SLOW = 60, Y_SLOW = CUP[1] - 0.45 + RISE_V * SLOW, STOP = (2 * (EYE - Y_SLOW)) / RISE_V;
for (let f = 0; f < frames + 8; f++) {
  const k = Math.min(1, Math.max(0, (f - SLOW) / STOP)), y = f < SLOW ? CUP[1] - 0.45 + RISE_V * f : Y_SLOW + RISE_V * STOP * (k - (k * k) / 2);
  const s = f < GO ? 0 : f < FULL ? (RUN_V * (f - GO) ** 2) / (2 * (FULL - GO)) : (RUN_V * (FULL - GO)) / 2 + RUN_V * (f - FULL);
  const u = Math.min(1, Math.max(0, (f - TILT) / (LEVEL - TILT))), v = Math.min(1, Math.max(0, (f - UP0) / (UP1 - UP0)));
  const pitch = f <= UP0 ? (Math.PI / 2 - 0.002) * (1 - (u - (0.3 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI))) : UP * (0.5 - 0.5 * Math.cos(Math.PI * v));
  const dir = [dC[0] * Math.cos(pitch), Math.sin(pitch), dC[2] * Math.cos(pitch)];
  // to UP0 the lens is on the run line; after it, it travels along its own line of sight at the same speed
  const pos = f <= UP0 ? [CUP[0] + dC[0] * s, y, CUP[2] + dC[2] * s] : rig[f - 1].pos.map((p, i) => p + RUN_V * dir[i]);
  const target = pos.map((p, i) => p + dir[i] * 8);
  table.push([...pos, ...target, 58, 0].map((p) => +p.toFixed(5))); rig.push({ pos, target, fov: 58, roll: 0 });
}
// The jet (lib/ksig.mjs JET), placed in the lens's own vertical plane: X metres along the line of sight, Y above it,
// nose TH above the line of sight. It overtakes from behind at 0.26 m/frame with its belly 0.1 m over the lens (nose
// past the lens as the lens passes the arch, tail past it 11 frames after DAY), nose 24 degrees below the line of sight
// so the belly lies across the picture; once the tail is clear it noses up past the line of sight and banks, so the
// lens ends looking at its back. From 8 frames after DAY it pulls away in one ease to FAR metres ahead and SIDE metres
// to the right, and from f424 it holds its bank and its place in the picture, still drawing away at AWAY m/frame so no two frames are
// the same; the last 11 delivered frames are a steady jet.
const JET0 = 368, sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const jet = []; for (let f = 0; f < frames + 8; f++) { const g = Math.max(JET0, f) - DAY, q = sm((g - 12) / 20), u = Math.min(1, (g - 8) / 26), FAR = 36.6 - 18 * 0.6, AWAY = 0.6, /* 36.6 m ahead at the last frame: korea-day opens on that picture */ S0 = +(process.env.KSIG_S0 ?? 0), SIDE = S0 + (+(process.env.KSIG_SIDE ?? 4.2) - S0) * q, D0 = +(process.env.KSIG_DIP ?? 0.42), DIP = D0 + (+(process.env.KSIG_DIP0 ?? 1.1) - D0) * (1 - sm((g - +(process.env.KSIG_E0 ?? 2)) / +(process.env.KSIG_E1 ?? 10))), PP = 0.75 + (+(process.env.KSIG_P0 ?? 0.8) - 0.75) * (1 - sm((g - +(process.env.KSIG_E0 ?? 2)) / +(process.env.KSIG_E1 ?? 10))), TH = -DIP + (DIP + 0.35) * q, X = g < 8 ? 0.4 + +(process.env.KSIG_X0 ?? 0) + 0.26 * g : 2.48 + +(process.env.KSIG_X0 ?? 0) * (1 - u) ** 3 + (FAR - 2.48) * ((u * u * u - 2 * u * u + u) * ((0.26 * 26) / (FAR - 2.48)) + 3 * u * u - 2 * u * u * u + (u * u * u - u * u) * ((AWAY * 26) / (FAR - 2.48))) + AWAY * Math.max(0, g - 34), Y = ((PP - X * Math.sin(DIP)) / Math.cos(DIP)) * (1 - q);
  const c = rig[Math.max(JET0, f)].pos, cp = Math.asin((rig[Math.max(JET0, f)].target[1] - c[1]) / 8), h = X * Math.cos(cp) - Y * Math.sin(cp), v = X * Math.sin(cp) + Y * Math.cos(cp);
  jet.push([c[0] + dC[0] * h - dC[2] * SIDE, c[1] + v, c[2] + dC[2] * h + dC[0] * SIDE, cp + TH, (+(process.env.KSIG_JB ?? 0.45)) * q].map((p) => +p.toFixed(4))); }
// the director's order is a 90 degree tilt inside this shot, so the pitch limit is raised from 40 to 90 deg/s;
// (check() counts heading reversals only; the pitch up after the jet is the one ordered change of pitch direction)
export const lint = { A: check(rig, 60, { pitchRate: 90 }, "ksig") };
export const cuts = [];
export const sim = { rig, jet, dC };
export const poses = { first: rig[0], last: rig[444] }; // delivered frames 0 and 222 (table is 60 per second)
const cam = { table, near: +(process.env.KSIG_NEAR ?? 0.012), far: 3000 };
const toCup = (x, z) => Math.atan2(CUP[0] - x, CUP[2] - z);
// The crowd is staged as a party: groups of two to four turned to each other, at different distances on both sides of
// the run, some dancing, some talking with cups, two at the card table, two on the sofas. Nobody stands on the line.
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const people = [];
const add = (at, yaw, style, o = {}) => people.push({ at: at.map((v) => +v.toFixed(3)), yaw: +yaw.toFixed(3), style, off: o.off ?? Math.round(rnd() * 4) / 4, amp: o.amp ?? 0.8 + 0.25 * rnd(), tall: +(o.tall ?? 0.92 + 0.16 * rnd()).toFixed(3), lean: o.lean, seat: o.seat });
// a group round (cx, cz): members on a ring of radius rad starting at angle a0, each facing the middle
const group = (cx, cz, rad, a0, styles) => styles.forEach((style, k) => { const a = a0 + (k * 2 * Math.PI) / styles.length + (rnd() - 0.5) * 0.3, x = cx + rad * Math.sin(a), z = cz + rad * Math.cos(a); add([x, z], Math.atan2(cx - x, cz - z) + (rnd() - 0.5) * 0.4, style); });
// three bent over the cup the lens is in (at the start of the run); at the pong table the thrower and a friend at the far end, one watching from each side
for (const [x, z, off] of [[-0.9, 0.8, 0], [-0.9, -0.75, 0.5], [0.9, 0.8, 0.25]].map(([r, a, o]) => [CUP[0] + a * dC[0] + r * dC[2], CUP[2] + a * dC[2] - r * dC[0], o])) add([x, z], toCup(x, z), "lean", { off, amp: 1, tall: 1, lean: +(process.env.KSIG_LEAN ?? 0.35) }); // one either side just ahead, one behind on the left
add([6.5, 9.6], Math.PI, "throw", { off: 0, amp: 0.7, tall: 1 }); add([5.1, 9.8], Math.PI - 0.3, "up", { off: 0 }); add([8.3, 6.4], -1.9, "pump", { off: 0.5 }); add([3.6, 6.3], 1.5, "talk");
// common room
group(-4.6, -12.6, 0.8, 0.4, ["talk", "talk", "groove"]); // by the bean bags, right of the run
group(-9.3, -9.6, 1.0, 1.1, ["up", "pump", "groove"]); // dancing, left
group(-4.7, -7.0, 0.62, 0, ["talk", "talk"]); // a pair close on the right
add([3.51, -5.2], -Math.PI / 2, "sit", { tall: 1 }); add([2.2, -6.6], 0.9, "talk"); // sofa on the right: one sitting, one standing by
add([-3.4, -3.2], Math.PI / 2, "table", { tall: 1 }); add([1.0, -3.1], -Math.PI / 2, "table", { tall: 1 }); // across the card table from each other
add([-7.93, -3.0], Math.PI / 2, "sit", { tall: 1 }); // sofa on the left
group(-10.3, -14.6, 0.75, 0.9, ["groove", "up", "pump"]); // dancing right beside the start of the run, left
group(-5.4, -14.2, 0.6, 2.2, ["talk", "talk"]); // right beside the start, right
group(-12.6, -5.2, 0.8, 0.2, ["talk", "groove", "talk"]); // far left
group(-1.2, -10.2, 0.8, 1.7, ["up", "groove", "pump"]); // dancing, right, further in
group(-11.0, -1.2, 0.6, 0.6, ["talk", "talk"]); // far left, at the half wall
// front lounge
group(0.4, 10.6, 0.85, 0.7, ["pump", "up", "groove"]); // dancing, right, behind the letters
group(0.6, 4.2, 0.6, 0, ["talk", "talk"]); // a pair on the right
group(-7.4, 10.4, 0.75, 2.0, ["groove", "talk", "up"]); // left, behind the letters
group(-9.4, 4.2, 0.7, 1.4, ["talk", "talk", "groove"]); // far left of the lounge
group(1.2, 14.3, 0.6, 0.3, ["talk", "groove"]); // right, near the door
group(-5.7, 15.6, 0.6, 1.2, ["talk", "talk"]); // left, near the door
add([-5.52, 6.25], 0, "sit", { tall: 1, seat: 1.2 }); // on the lounge sofa, left
group(-3.4, 14.6, 0.6, 2.6, ["groove", "talk"]); // left, close
group(-1.2, 6.8, 0.8, 1.1, ["pump", "groove", "up"]); // dancing, left, past the half wall
group(-5.6, 3.4, 0.7, 0.4, ["pump", "up", "groove"]); // dancing, close on the right, between the half wall and the lounge sofa
for (const c of people) { const t = ((c.at[0] - C0[0]) * dC[0] + (c.at[1] - C0[2]) * dC[2]), px = C0[0] + dC[0] * t, pz = C0[2] + dC[2] * t, dist = Math.hypot(c.at[0] - px, c.at[1] - pz); if (dist < 0.85 && c.style !== "lean") throw new Error(`ksig: ${c.style} at ${c.at} is ${dist.toFixed(2)} from the run`); }
// The title is two lines of paper letters over the front lounge, KAPPA above SIGMA, centred on the run line and turned
// to face the oncoming lens, which passes under it. Each line stands on a paper strip (a pop-up book tab). Letter k of
// the ten starts at sixteenth k and takes RISE sixteenths, so the last lands on the bar-3 downbeat.
const T0 = BAR3 - (9 + RISE) * (BEAT / 4);
const TZ = +(process.env.KSIG_TZ ?? 13.5), TX = C0[0] + ((TZ - C0[2]) / dC[2]) * dC[0], TH = +(process.env.KSIG_TH ?? 1.9), TY = [4.5, 2.5], THEAD = Math.atan2(-dC[0], -dC[2]);
const title = `{ const strips = new THREE.Group(); strips.name = "film-ksig-strips"; strips.visible = true; __qa.scene.add(strips);
  ${JSON.stringify(TY)}.forEach((y, k) => { const W = window.__letters.add({ id: "ksig" + k, text: ["KAPPA", "SIGMA"][k], at: [${TX.toFixed(3)}, y, ${TZ}], heading: ${THEAD.toFixed(4)}, height: ${TH} });
    const m = new THREE.Mesh(new THREE.BoxGeometry(60, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 1, emissive: 0x4a2f1c, emissiveIntensity: 0.06 })); m.position.set(${TX.toFixed(3)}, y - 0.06, ${TZ}); m.rotation.y = ${THEAD.toFixed(4)}; m.userData.noPop = true; strips.add(m); }); }`;
// The sky after the day step (film-only, built the way the site builds its own: soft white puffs painted on a canvas,
// drawn as billboards). Clouds are fixed in the air around the lens's last 20 frames of path, so they slide outward
// with parallax as the lens climbs after the jet; all but one thin wisp (upper left) are out of frame at the last
// frame. Contrail: three puffs per table frame from each engine from CON0, left where the engine was, growing and thinning
// with age. Wing lights: red left, green right, on for every other sixteenth (off at the last frame).
const CON0 = 400, CON1 = 418, LIFE = 12, SIX = BEAT / 4, LAST = rig[430], fw = unit(LAST.pos, LAST.target), rt = [-dC[2], 0, dC[0]], upv = [fw[1] * rt[2] - fw[2] * rt[1], fw[2] * rt[0] - fw[0] * rt[2], fw[0] * rt[1] - fw[1] * rt[0]].map((v) => -v);
const CLOUDS = [[-6, 1, 2, 5, 0.6], [-3, -5.5, 3, 5, 0.6], [5.5, 5.5, 3.5, 5, 0.6], [8, -3, 3.5, 5, 0.6], [-14, 4, 9, 8, 0.5], [13, -6, 8, 8, 0.5], [-13, -5, 8, 8, 0.5], [13.5, 7, 9, 7, 0.5]]
  .map(([x, y, z, S, o]) => [...LAST.pos.map((p, k) => +(p + rt[k] * x + upv[k] * y + fw[k] * z).toFixed(3)), S, o]);
const sky = process.env.KSIG_NOSKY ? `window.__ksigSky = { step() {} };` : `{
  const canvas = (w, h, paint) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  let seed = 4242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const puff = (g, x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255," + a + ")"); gr.addColorStop(0.55, "rgba(255,255,255," + a * 0.75 + ")"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const cum = canvas(256, 128, (g) => { for (let n = 0; n < 16; n++) puff(g, 48 + rnd() * 160, 78 - rnd() * 34, 22 + rnd() * 20, 0.5); for (let n = 0; n < 8; n++) puff(g, 36 + n * 26, 92, 24, 0.4); }), dot = canvas(64, 64, (g) => puff(g, 32, 32, 31, 0.9));
  const root = new THREE.Group(); root.name = "film-ksig-sky"; root.visible = false; __qa.scene.add(root);
  const spr = (map, color, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData.noPop = true; s.frustumCulled = false; root.add(s); return s; };
  for (const [x, y, z, S, o] of ${JSON.stringify(CLOUDS)}) { const s = spr(cum, 0x8f8aa6, o); s.position.set(x, y, z); s.scale.set(S, S / 2, 1); }
  const JT = ${JSON.stringify(jet.map((j) => j.map((v) => +v.toFixed(3))))}, o = new THREE.Object3D(), trail = [];
  for (let n = ${CON0} * 3; n < ${CON1} * 3; n++) for (const side of [-1, 1]) { const j = n / 3, a = Math.floor(n / 3), q = j - a, L = JT[a].map((v, n) => v + (JT[a + 1][n] - v) * q); o.position.set(L[0], L[1], L[2]); o.rotation.set(-L[3], ${Math.atan2(dC[0], dC[2]).toFixed(4)}, L[4], "YXZ"); o.updateMatrixWorld(true);
    const s = spr(dot, 0xf4f1ec, 0); s.position.set(side * 2.25, -0.45, -1.1).applyMatrix4(o.matrixWorld); s.userData.j = j; trail.push(s); }
  const jetG = __qa.scene.getObjectByName("film-ksig-jet"), lamps = [[-3.9, 0xff2a2a], [3.9, 0x2aff6a]].map(([x, c]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false })); m.position.set(x, 0.1, -0.2); m.userData.noPop = true; jetG.add(m); return m; });
  window.__ksigSky = { step(i, iF) { root.visible = iF >= ${DAY}; for (const c of root.children) if (!('j' in c.userData)) c.material.color.set(0x8f8aa6).multiplyScalar(Math.max(0.35, window.__ksigDim)); const on = iF >= ${DAY} && iF < 428 && Math.floor(iF / ${SIX}) % 2 === 0; for (const l of lamps) l.visible = on; const bc = jetG.getObjectByName('film-ksig-beacon'); if (bc) bc.visible = iF < 428 && Math.floor(iF / ${SIX}) % 2 === 1; const wl = jetG.getObjectByName('film-ksig-warm'); if (wl) wl.intensity = iF < ${DAY} ? ${+(process.env.KSIG_WARM ?? 0.35)} : 0;
    for (const s of trail) { const age = i - s.userData.j; s.visible = age >= 0; if (age < 0) continue; const k = 0.22 + 0.014 * age; s.scale.set(k, k, 1); s.material.opacity = 0.07 * Math.min(1, Math.max(0, age - 1.5) / 4) * Math.max(0, 1 - age / ${LIFE}); } } };
}`;
const party = PARTY({ people, cup: CUP, target: TGT, release: -60, land: -30, drop: 6, inCup: [0, Math.round(2 * BEAT)], fills: [[0, [dC[0], dC[2]]]], out: [1e8, 1e8 + 1], day: DAY, key: (process.env.KSIG_KEY ?? "1.6,16,10").split(",").map(Number) });
const DBG = process.env.KSIG_DEBUG ?? ""; // diagnosis of renderer hangs: nocrowd | nolamp | hideN (crowd member N)
const dbg = [...DBG.matchAll(/hide(\d+)/g)].map((m) => `__party.batch.hide(${m[1]});`).join("") + (DBG.includes("nocrowd") ? "__party.batch.mesh.visible = false;" : "");
const live = `{ window.__party?.step(i, beat, iF); ${dbg}
  { const n = Math.floor((iF - ${DAY}) / ${SIX}) + 1; /* night to dusk in hard steps, one per sixteenth, the first under the belly */ if (n >= 0) __film.hour([21, 20, 19, 18, 17, 16, ${+(process.env.KSIG_HOUR ?? 15)}][Math.min(6, n)]); window.__ksigDim = n < 0 ? 0.22 : [0.22, 0.28, 0.36, 0.5, 0.68, 0.85, 1][Math.min(6, n)]; }
  { const JT = ${JSON.stringify(jet)}, J = JT[i0].map((v, n) => v + (JT[i1][n] - v) * k), g = __qa.scene.getObjectByName("film-ksig-jet"); g.visible = i >= ${JET0}; for (const [c, m] of Object.entries(g.userData.mats)) { m.emissiveIntensity = iF < ${DAY} ? ${+(process.env.KSIG_GLOW ?? 0.05)} : 0; /* the party's dimmed lights leave it black before the first sky step */ m.color.set(c).multiplyScalar(window.__ksigDim); /* the underside dressing is only drawn while the underside can be seen */ if (c === '#4a4a48' || c === '#55554f' || c === '#8a8676' || c === '#6e6c62') m.visible = iF < 404; } g.position.set(J[0], J[1], J[2]); g.rotation.set(-J[3], ${Math.atan2(dC[0], dC[2]).toFixed(4)}, J[4], "YXZ"); g.updateMatrixWorld(true); window.__ksigSky.step(i, iF); }
  { const s = (i - ${T0}) / ${BEAT / 4}; window.__letters.pop("ksig0", s); window.__letters.pop("ksig1", s - 5); const st = __qa.scene.getObjectByName("film-ksig-strips");  }
  const h = Math.floor((iF + 0.5) / (beat / 2)); if (${!DBG.includes("nolamp")}) for (const p of __qa.interactables()) if (p.kind === "lamp" && p.on !== (h % 2 === 0)) __qa.roomLife.use(p.id); }`;
export default {
  id: "ksig",
  frames,
  preroll: 2,
  setup: async (page) => {
    await stanfordNight(page);
    await page.evaluate(() => __film.go("kappa"));
    await page.waitForFunction(() => window.__qa?.roomLife?.roomId && window.__qa.interactables?.().length > 5, null, { timeout: 600000 });
    await page.waitForTimeout(10000);
    // The white "not found yet" hint sparkles over every prop are site UI: mark the room's props as found.
    await page.evaluate(async () => {
      const m = await import("/src/game/core/discoveries.ts");
      const found = { ...m.useDiscoveries.getState().found };
      for (const p of __qa.interactables()) found[`${__qa.roomLife.roomId}:${p.id}`] = true;
      m.useDiscoveries.setState({ found });
    });
  },
  // village-weather, ambient-wildlife: the island's drifting weather motes and birds would cross the room
  pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM + party + LETTERS + title + JET + sky, hidden: ["player-location-arrow", "village-player", "village-weather", "ambient-wildlife"] }),
  frame: frameFn(cam, live),
};
