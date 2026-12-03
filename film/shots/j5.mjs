// j5: the station, one shot, one straight line and one turn. In over the street landing at the descent's speed
// and pitch (10.5 m/s, easing once), down the real street stair, across the concourse through the wide fare lane,
// down the platform stair as the Line 5 train runs in and brakes, one right turn in through a door as it
// opens and straight across the car at the doors on its far side, which close across the lens: closed on the
// last two frames. j6 opens on the same closed leaves. [Giga Berlin 43-45]
import { check } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { lapsePrep } from "./_lapse.mjs";
import { WELL, STAIR_SRC } from "./_stairwell.mjs";

export const X2F = 61, FRAMES = 2 * (281 - X2F), DOOR_Z = -6.7, FAR_X = 8.17, LEAF = { half: 0.63, h: 2.04, y: 1.06, travel: 0.61, wall: "#565d68" };
export const IN = { above: 1.6, back: 1.1, slope: 0.382 }; // the in pose: metres above the street landing and before the stair's top edge, on the descent's slope
// Film frames (the shot starts on film frame X2F): the train stops and the doors start opening on 209 (beat 15),
// the far doors start closing on 253 and meet on 258 (beat 18.5), the train pulls out on 259 and the tunnel's
// lamps streak past the door glass until 278; the shot ends on 280 (j6 starts on 281).
const at30 = (film) => (film - X2F) / 30;
const T_END = at30(280), D_END = 0.9;                      // lens 0.4 m from the leaves once it is across the car
const CLOSE = [at30(253), at30(258)], T_ARR = CLOSE[0], T_DEP = at30(259), T_OUT = at30(279);
const STOP = Number(process.env.J5_STOP ?? at30(209));     // seconds into the shot at which the train stops and the doors start
export const VH = Number(process.env.J5_VH ?? 9); // the lens' speed where x2 hands over (x2 eases to it before the entrance)
const V0 = VH, TAU = Number(process.env.J5_TAU ?? 3), K = 0.12, xAt = (z) => K * (25.5 - z); // past the fare gates the line runs 7 degrees right, through the wide lane
// In the stairwell (film-only, _stairwell.mjs) the line is straight down its middle: the descent's slope until it is
// CLEAR above the treads, then parallel to the flight. From the foot it bears right to the wide fare lane.
const CLEAR = 1.45, SL = (WELL.top[0] - WELL.foot[0]) / (WELL.top[1] - WELL.foot[1]), U1 = (IN.above - IN.slope * IN.back - CLEAR) / (IN.slope - SL), yIn = (u) => WELL.top[0] + IN.above - IN.slope * (u + IN.back);
const way = [[WELL.xc, yIn(-20), WELL.top[1] + 20], [WELL.xc, yIn(U1), WELL.top[1] - U1], [WELL.xc, WELL.foot[0] + CLEAR, WELL.foot[1]], [2.4, 4.7, 6], [xAt(2.3), 4.7, 2.3], [xAt(-4.3), 1.5, -4.3], [xAt(DOOR_Z), 1.5, DOOR_Z], [FAR_X + 12, 1.4, DOOR_Z]];
// The path: the way points joined, sampled every 2 cm, corners rounded (sigma 0.5 m).
const DS = 0.02, SIG = 25, fine = [];
for (let i = 1; i < way.length; i++) { const l = Math.hypot(...way[i].map((v, c) => v - way[i - 1][c])), n = Math.round(l / DS);
  for (let j = 0; j < n; j++) fine.push(way[i - 1].map((v, c) => v + ((way[i][c] - v) * j) / n)); }
const gw = []; for (let j = -3 * SIG; j <= 3 * SIG; j++) gw.push(Math.exp(-(j * j) / (2 * SIG * SIG)));
const path = fine.map((_, f) => { const p = [0, 0, 0]; let sum = 0;
  gw.forEach((g, j) => { const q = fine[Math.max(0, Math.min(fine.length - 1, f + j - 3 * SIG))]; q.forEach((v, c) => (p[c] += v * g)); sum += g; }); return p.map((v) => v / sum); });
const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(...path[i].map((v, c) => v - path[i - 1][c])));
const P = (s) => { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1); return path[lo].map((v, c) => v + (path[hi][c] - v) * u); };
const sWhere = (test) => { let i = 0; while (!test(path[i])) i++; return cum[i]; };
const S0 = sWhere((p) => p[2] <= 20.9 + IN.back), S_END = sWhere((p) => p[0] >= FAR_X - 0.035 - D_END);
// Speed: V0 at the cut, easing once (time constant TAU) to V1, then braking over BRAKE seconds to a creep as the
// lens reaches the far doors at T_ARR (it rides with the car from there). V1 is solved for that arrival.
const BRAKE = 0.8, CREEP = 0.06, HZ = 240;
const vAt = (t, v1) => { const v = v1 + (V0 - v1) * Math.exp(-Math.max(0, t) / TAU); if (t <= T_ARR - BRAKE) return v; if (t >= T_ARR) return CREEP;
  const u = (t - (T_ARR - BRAKE)) / BRAKE; return CREEP + (v - CREEP) * 0.5 * (1 + Math.cos(Math.PI * u)); };
const run = (v1, T) => { let s = 0; for (let i = 0; i < Math.round(T * HZ); i++) s += vAt((i + 0.5) / HZ, v1) / HZ; return s; };
let lo1 = 0.2, hi1 = V0; for (let i = 0; i < 60; i++) { const m = (lo1 + hi1) / 2; if (run(m, T_ARR) < S_END - S0) lo1 = m; else hi1 = m; }
const V1 = (lo1 + hi1) / 2, sTab = [0]; for (let i = 0; i < (T_END + 2) * HZ; i++) sTab.push(sTab[i] + vAt((i + 0.5) / HZ, V1) / HZ);
const sAt = (t) => t < 0 ? S0 + V0 * t : S0 + sTab[Math.min(sTab.length - 1, Math.round(t * HZ))];
// Lens: yaw along the heading, smoothed in time and LEAD seconds ahead of the path (it looks into the turn);
// pitch eases once from the descent's to PITCH and holds, whatever the stairs do. Level horizon.
const N = FRAMES + HANDLE + 2, PAD = 240, LEAD = Number(process.env.J5_LEAD ?? 0), PITCH = -0.09, pos = Array.from({ length: N + 1 + 2 * PAD }, (_, i) => P(sAt((i - PAD) / 60)));
const raw = pos.map((_, i) => { const a = pos[Math.max(0, i - 1)], b = pos[Math.min(pos.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[2] - a[2])); });
const YS = Number(process.env.J5_YS ?? 53), yaw = raw.map((_, i) => { let a = 0, s = 0; for (let j = -3 * YS; j <= 3 * YS; j++) { const g = Math.exp(-(j * j) / (2 * YS * YS)); a += raw[Math.max(0, Math.min(raw.length - 1, i + j))] * g; s += g; } return a / s; });
const pitchAt = (t) => PITCH + (-Math.atan(IN.slope) - PITCH) * Math.exp(-Math.pow(Math.max(0, t) / 0.9, 2));
const lens = (f) => { const i = Math.min(yaw.length - 1, f + PAD + Math.round(LEAD * 60)); return [yaw[i], pitchAt(f / 60)]; };
const table = Array.from({ length: N + 1 }, (_, f) => { const p = pos[f + PAD], [y, pt] = lens(f), c = Math.cos(pt);
  return { pos: p, target: [p[0] + Math.sin(y) * c * 3, p[1] + Math.sin(pt) * 3, p[2] - Math.cos(y) * c * 3], fov: 68, roll: 0, near: f > (T_ARR - 1.2) * 60 ? 0.03 : 0.1 }; });
table.lint = check(table, 60, undefined, "j5");
table.v1 = V1;
// Film frames of the shot's events, for the report.
const filmAt = (test) => { let f = 0; while (f < N && !test(pos[f + PAD])) f++; return X2F + Math.floor(f / 2); };
export const EVENTS = { stairTop: filmAt((p) => p[2] <= 20.9), stairBottom: filmAt((p) => p[2] <= 15.5), platformStairTop: filmAt((p) => p[2] <= 2.3), platform: filmAt((p) => p[2] <= -4.3),
  trainStops: X2F + Math.round(STOP * 30), doorsOpen: X2F + Math.round(STOP * 30), board: filmAt((p) => p[0] >= 5.2), farDoorsClose: [253, 258], tunnel: [259, 278], out: 280, v1: +V1.toFixed(2) };
// The far doors as the lens meets them on the frame after the last (j6's first): distance to the leaves and the
// door plane's yaw to the lens.
export const OUT = (() => { const f = Math.round((T_END + 1 / 30) * 60), p = pos[f + PAD];
  return { d: FAR_X - 0.035 - p[0], yaw: lens(f)[0] - Math.PI / 2, v: V1, camY: +p[1].toFixed(3) }; })();

// Film-only grade: the site lights its station like a showroom. Every lit surface of the station (floors, walls,
// ceiling, train) is drawn at GRADE of its colour for the whole shot; lamps, signs, LED boards and people keep theirs.
const GRADE = Number(process.env.J5_GRADE ?? 0.45);
// Film-only: more people waiting. The site's two waiting commuters are redrawn at these platform spots (x, z, turn).
const CROWD = [[2.2, -8.3, 0.3], [4.4, -9.2, -0.2], [2.4, -10.6, 0.5], [4.45, -12.6, 0.1], [2.6, -14.2, -0.4], [4.4, -15.8, 0.25], [2.3, -17.4, 0.6]];

// One door leaf, film-only, the size of the site's (SubwayStation leaf): flat colours so it draws the same in the
// station and over the Han. Local x is the slide axis, z faces the lens; `sd` is the side it slides to.
export const LEAF_SRC = `const filmLeaf = (T, L, sd) => { const g = new T.Group(), flat = (hex) => new T.MeshBasicMaterial({ color: hex, toneMapped: false, fog: false });
  const box = (hex, w, h, d, x, y) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), flat(hex)); o.position.set(x, y, 0); o.frustumCulled = false; o.renderOrder = 999; g.add(o); };
  box("#7c8490", L.half, L.h, 0.07, 0, 0);                              // panel
  box("#5d646e", L.half, 0.3, 0.074, 0, -L.h / 2 + 0.15);               // kick plate
  box("#6f4fb0", L.half, 0.07, 0.074, 0, -0.2);                         // the line's purple band
  box("#22262d", L.half - 0.14, 0.78, 0.076, 0, 0.4);                   // window frame
  box("#0b1222", L.half - 0.2, 0.72, 0.08, 0, 0.4);                     // glass
  box("#111317", 0.024, L.h, 0.082, -sd * (L.half / 2 - 0.012), 0);     // rubber seal at the meeting edge
  return g; };
`;
// The shot comes in out of x2's dark street stairwell: the whole picture is multiplied by the stairwell's blue-black
// and steps to the station's own balance in three hard steps on the sixteenth grid (film 67, 70, 74). Film-only.
const DARK = `{ const T = window.__T; let q = k.state.dark;
  if (!q) { q = k.state.dark = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { c: { value: new T.Vector3(1, 1, 1) } }, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }", transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor }));
    q.frustumCulled = false; q.renderOrder = 100000; q.name = "film-dark"; __qa.scene.add(q); }
  const film = ${X2F} + Math.floor((f * 30) / fps + 1e-6), s = film < 67 ? [0.14, 0.17, 0.32] : film < 70 ? [0.3, 0.35, 0.56] : film < 74 ? [0.5, 0.56, 0.76] : film < 77 ? [0.74, 0.78, 0.9] : null;
  q.visible = !!s; if (s) q.material.uniforms.c.value.set(...s); }`;
const shot = koreaFlight({
  id: "j5",
  frames: FRAMES,
  table,
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await lapsePrep(page);
    await page.evaluate(`(async () => { const [rig, kit, gait, wardrobe, state, cast] = await Promise.all(["/src/game/world/character/CharacterRig.tsx", "/src/game/world/character/rig.ts", "/src/game/world/character/locomotion.ts", "/src/game/world/character/wardrobe.ts", "/src/game/core/npcState.ts", "/src/game/world/character/cast.ts"].map((u) => import(u))); window.__rig = { rig, kit, gait, wardrobe, state, cast }; })()`);
    await page.waitForTimeout(12000);
  },
  tick: new Function("t", "f", "fps", "k", `(${dress(STOP, { z: DOOR_Z, x: FAR_X, close: CLOSE, dep: T_DEP, out: T_OUT, ...LEAF }, { grade: GRADE, crowd: CROWD, lane: 5, well: true }).toString()})(t, f, fps, k); ${process.env.J5_DARK ? DARK : ""}`),
});
shot.preroll = 1000; // a resumed render replays the whole shot
export default shot;

// Film-only (allowed by the owner for the video), added at capture time:
// - Set dressing: the station is a cut-away diorama with no ceiling, so the lens saw the void above the platform
//   and inside the car. A platform ceiling with light strips, a higher concourse ceiling with the bulkhead
//   between them, a wall behind the track, and a roof on the train (it rides with the train).
// - Timetable: the site's train eases in and crawls for its last second. Here its phase is set every frame so it
//   is still running at about 9 m/s a second before it stops at `stop` seconds, and the doors open in 0.5 s.
//   `stop` null = docked with the doors open for the whole shot.
// - Far doors (`far`): the car is open on its track side. A dark wall closes it, with one pair of door leaves the
//   size of the site's (core/subway DOOR_HALF, SubwayStation leaf) opposite the door the lens comes in by. They
//   stand open on a dim blue panel and slide shut between far.close[0] and far.close[1] seconds.
// - `more.grade`: renderer exposure, see GRADE. `more.crowd`: see CROWD. `more.park`: where the (unseen) player
//   — `more.lane`: the fare lane kept open. With `more.grade` the concourse ceiling is the underside of the
//   night street: paving around the stair well, and the well's walls.
export function dress(stop, far = null, more = {}) { return new Function("t", "f", "fps", "k", `const stop = ${stop}, far = ${JSON.stringify(far)}, more = ${JSON.stringify(more)};
    // The waiting crowd: a film-only draw of the site's own villager rig (character/CharacterRig RigBatch), one
    // villager per mark. The cast is picked once, by index, from the Korea villagers so that no two share a hair
    // (style and colour) or a top colour, and each is given its own height; they stand, posed from the film's time.
    if (more.crowd && !k.state.crowd && window.__rig) { k.state.crowd = true; const T = window.__T, S0 = __qa.scene, R = window.__rig, st = k.state;
      const pool = R.state.activeNpcCrowd("korea").map((e) => ({ npc: e.npc, o: R.cast.outfitFor(e.npc) })), seen = { hair: new Set(), top: new Set(), head: new Set() }, picked = [];
      const keys = (o) => ({ hair: o.hair.style + o.hair.color, top: o.top.color + (o.outer ? o.outer.color : ""), head: o.head ? o.head.kind + o.head.color : "" });
      for (const strict of [2, 1, 0]) for (const c of pool) { if (picked.length >= more.crowd.length || picked.includes(c)) continue; const q = keys(c.o);
        if (seen.hair.has(q.hair) || (strict > 0 && seen.top.has(q.top)) || (strict > 1 && q.head && seen.head.has(q.head))) continue; seen.hair.add(q.hair); seen.top.add(q.top); seen.head.add(q.head); picked.push(c); }
      const H = [1.0, 0.86, 1.12, 0.93, 1.06, 0.8, 1.17, 0.97, 0.89, 1.09], N = picked.length;
      const looks = picked.map((c, j) => R.wardrobe.compileOutfit({ ...c.o, build: { ...(c.o.build || {}), height: 1 } }, "film-wait:" + c.npc.id));
      st.crowdIds = picked.map((c) => c.npc.id);
      const batch = new R.rig.RigBatch(looks, "high"), geo = R.kit.rigGeometries("high", false);
      for (const kind of R.kit.KINDS) { if (!(batch.capacity[kind] > 0)) continue; const m = new T.InstancedMesh(geo[kind], R.kit.rigKindMaterial(kind), batch.capacity[kind]);
        m.name = "film-crowd"; m.frustumCulled = false; m.castShadow = !R.kit.NO_CAST.has(kind); m.receiveShadow = true; m.userData.noBake = true; m.count = 0; batch.meshes[kind] = m; S0.add(m); }
      const HZ = 240, base = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), up = new T.Vector3(0, 1, 0); let gaits = null, steps = 0, poses = [];
      const before = S0.onBeforeRender; S0.onBeforeRender = function (...a) { const want = Math.round((st.t || 0) * HZ) + HZ;
        if (!gaits || want < steps) { gaits = picked.map((_, j) => R.gait.createGait(5 + j * 29)); steps = 0; }
        for (; steps < want || !poses.length; steps++) picked.forEach((_, j) => { poses[j] = R.gait.stepGait(gaits[j], 1 / HZ, 0, 0, Math.PI / 2 + more.crowd[j][2], {}); });
        picked.forEach((_, j) => { const [x, z, tn] = more.crowd[j]; at.set(x, 0, z); turn.setFromAxisAngle(up, Math.PI / 2 + tn); base.compose(at, turn, size.setScalar(0.67 * H[j % H.length])); batch.write(j, poses[j], base, looks[j]); });
        batch.commit(N); before.apply(this, a); }; }
    k.state.t = t;
    if (far && k.state.leaves) { const u = Math.min(1, Math.max(0, (t - far.close[0]) / (far.close[1] - far.close[0])));
      k.state.leaves.forEach((o, i) => { o.position.z = far.z + (i ? 1 : -1) * (far.half / 2 + (1 - u) * far.travel); });
      // the train pulls out: the tunnel wall and its lamps run past the door glass (in the render, so the blur is the film's); out of the tunnel on far.out, the glass is the night again
      const T = window.__T, st = k.state, tau = Math.max(0, t - far.dep), gone = (f * 60) / fps >= far.out * 60;
      if (!st.tun) { const c = document.createElement("canvas"); c.width = 4096; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#0b1222"; g.fillRect(0, 0, 4096, 64); g.fillStyle = "#1c2233"; g.fillRect(0, 44, 4096, 4); g.fillStyle = "#151b2b"; g.fillRect(0, 52, 4096, 12);
        // strip lights along the tunnel wall, 3 m lit and 1 m dark, soft ends: a line of light that runs, not lamps that flash
        for (let x = 150; x < 4096; x += 409.6) { const gr = g.createLinearGradient(x, 0, x + 307, 0); gr.addColorStop(0, "rgba(255,206,140,0)"); gr.addColorStop(0.12, "rgba(255,206,140,1)"); gr.addColorStop(0.88, "rgba(255,206,140,1)"); gr.addColorStop(1, "rgba(255,206,140,0)"); g.fillStyle = gr; g.fillRect(x, 14, 307, 7); }
        st.tun = k.state.leaves.map((o) => { const tex = new T.CanvasTexture(c); tex.colorSpace = "srgb"; tex.wrapS = T.RepeatWrapping; tex.repeat.set((far.half - 0.2) / 40, 1); const m = new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }); m.userData.flat = o.children[4].material; return m; }); }
      k.state.leaves.forEach((o, i) => { const m = st.tun[i], on = tau > 0 && !gone; o.children[4].material = on ? m : m.userData.flat; if (on) m.map.offset.x = (o.position.z + 0.4 + 14 * tau * tau) / 40; }); }
    const P = stop === null ? 7 : t < stop ? Math.max(0.4, 5 * (1 - Math.sqrt(Math.min(1, (6 * Math.pow(stop - t, 1.5)) / 46)))) : Math.min(6.6, 5 + (t - stop) * 1.6);
    if (f === -1) __qa.subway.goto(-6, 13);
    if (more.lane != null && (f === -1 || f % 20 === 0)) __qa.subway.tap(more.lane); // the fare lane the lens goes through stands open
    // never backwards (a sub-frame step can overshoot the timetable): the site reads a backward phase as the next train
    __qa.subway.phase(f < 0 ? P : Math.max(P, __qa.subway.state().phase || 0));
    if (k.state.dressed) return; k.state.dressed = true;
    if (more.well) { ${STAIR_SRC} __qa.scene.add(filmStairwell(window.__T, undefined, true)); }
    const S = __qa.scene, st = S.getObjectByName("subway-station"), tr = S.getObjectByName("subway-train-baked");
    let Mesh, Box, wall;
    S.traverse((o) => { if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor; if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor; });
    st.traverse((o) => { if (!wall && o.type === "Mesh" && o.material && o.material.color && o.material.emissive) wall = o.material; });
    const mat = (hex, glow) => { const m = wall.clone(); m.map = null; m.transparent = false; m.opacity = 1; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.vertexColors = false; m.visible = true; m.colorWrite = true; m.needsUpdate = true; m.color.set(hex); m.emissive.set(hex); m.emissiveIntensity = glow; m.side = 2; return m; };
    const slab = mat(more.grade ? "#8a8780" : "#cfcac0", more.grade ? 0.3 : 0.55), dark = mat("#3a3a3c", 0.25), lamp = mat("#fff6e0", 1.6);
    const box = (parent, m, x0, x1, y0, y1, z0, z1) => { const o = new Mesh(new Box(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.name = "film-set"; o.frustumCulled = false; parent.add(o); return o; };
    const root = st.children[0];
    tr.geometry.computeBoundingBox(); const b = tr.geometry.boundingBox;
    box(root, slab, -8.8, 8.8, 4.3, 4.5, -26.2, -4.25);          // platform ceiling, above the wall tops
    if (!more.grade) { box(root, slab, -8.8, 8.8, 4.5, 6.6, -4.45, -4.25); box(root, slab, -8.8, 8.8, 6.6, 6.8, -4.45, 12); } // bulkhead, concourse ceiling
    else { const pave = mat("#2c2f36", 0.12);
      box(root, slab, -8.8, 8.8, 4.5, 6.2, -4.45, -4.25);
      for (const [x0, x1, z0, z1] of [[-8.8, 8.8, -4.45, 15.5], [-8.8, -1.92, 15.5, 23.2], [1.92, 8.8, 15.5, 23.2]]) { box(root, slab, x0, x1, 6.2, 6.36, z0, z1); box(root, pave, x0, x1, 6.36, 6.4, z0, z1); }
      // concourse ceiling: beams and light strips; the bulkhead carries the line's band
      for (let z = -3; z < 15; z += 3.2) { box(root, dark, -8.8, 8.8, 6.06, 6.2, z - 0.14, z + 0.14); for (const x of [-5.6, -2.2, 2.2, 5.6]) box(root, lamp, x - 0.1, x + 0.1, 6.17, 6.2, z + 0.5, Math.min(15.3, z + 2.7)); }
      box(root, mat("#7d5bbe", 0.5), -8.8, 8.8, 4.95, 5.1, -4.25, -4.23);
      // the line map, on the blank wall beside the platform stair (film-only art; the stations are the site's)
      { const T = window.__T, c = document.createElement("canvas"); c.width = 1536; c.height = 640; const g = c.getContext("2d");
        g.fillStyle = "#162143"; g.fillRect(0, 0, 1536, 640); g.fillStyle = "#7d5bbe"; g.fillRect(0, 0, 1536, 26); g.fillRect(0, 614, 1536, 26);
        g.beginPath(); g.arc(120, 150, 62, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.font = "bold 84px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("5", 120, 154);
        g.textAlign = "left"; g.font = "bold 76px sans-serif"; g.fillText("5\uD638\uC120  Line 5", 220, 152);
        g.strokeStyle = "#7d5bbe"; g.lineWidth = 22; g.beginPath(); g.moveTo(170, 400); g.lineTo(1366, 400); g.stroke();
        [["\uAD11\uC7A5", "Plaza", 170], ["\uD55C\uAC15\uB098\uB8E8", "Hangang Pier", 768], ["\uACF5\uD56D", "Airport", 1366]].forEach(([ko, en, x], i) => {
          g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, 400, 30, 0, 7); g.fill(); g.strokeStyle = i === 0 ? "#ffcf3a" : "#7d5bbe"; g.lineWidth = 10; g.stroke();
          g.fillStyle = "#ffffff"; g.textAlign = i === 0 ? "left" : i === 2 ? "right" : "center"; const tx = i === 0 ? x - 30 : i === 2 ? x + 30 : x;
          g.font = "bold 64px sans-serif"; g.fillText(ko, tx, 490); g.font = "40px sans-serif"; g.fillStyle = "#b9c2e6"; g.fillText(en, tx, 556); });
        const tex = new T.CanvasTexture(c); tex.colorSpace = "srgb"; tex.anisotropy = 8;
        const o = new T.Mesh(new T.PlaneGeometry(3.1, 1.29), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); o.rotation.y = -Math.PI / 2; o.position.set(4.5, 2.42, -2.35); o.name = "film-set"; root.add(o);
        const fr = box(root, dark, 4.51, 4.535, 1.74, 3.1, -3.95, -0.75); }
    }
    box(root, dark, 8.75, 8.9, -1.4, 4.3, -26.2, -4.25);         // wall behind the track
    box(root, dark, -8.8, 8.9, -1.4, 4.3, -26.4, -26.2);         // end wall
    for (const x of [-2.6, 2.6]) for (let z = -24; z < -5; z += 3.2) box(root, lamp, x - 0.12, x + 0.12, 4.26, 4.3, z, z + 2.2);
    for (let z = -24; z < -5; z += 3.2) box(root, lamp, 5.3, 5.5, 4.26, 4.3, z, z + 2.2);
    box(tr, slab, b.min.x, b.max.x, b.max.y, b.max.y + 0.08, b.min.z, b.max.z);
    k.state.bbox = [b.min.toArray(), b.max.toArray(), tr.position.toArray()];
    if (far) { ${LEAF_SRC} const T = window.__T, wallM = new T.MeshBasicMaterial({ color: far.wall, toneMapped: false }), y0 = far.y - far.h / 2, y1 = far.y + far.h / 2;
      // the car's far wall, with the doorway: the track wall and one tunnel lamp show through it
      box(tr, wallM, far.x + 0.1, far.x + 0.16, b.min.y, b.max.y, b.min.z, far.z - far.half); box(tr, wallM, far.x + 0.1, far.x + 0.16, b.min.y, b.max.y, far.z + far.half, b.max.z);
      box(tr, wallM, far.x + 0.1, far.x + 0.16, y1, b.max.y, far.z - far.half, far.z + far.half); box(tr, wallM, far.x + 0.1, far.x + 0.16, b.min.y, y0, far.z - far.half, far.z + far.half);
      box(root, new T.MeshBasicMaterial({ color: "#ffb45e", toneMapped: false }), 8.7, 8.74, 1.46, 1.56, far.z - 0.4, far.z + 0.4);
      k.state.leaves = [-1, 1].map((sd) => { const o = filmLeaf(T, far, sd); o.rotation.y = -Math.PI / 2; o.position.set(far.x, far.y, far.z + sd * (far.half / 2 + far.travel)); tr.add(o); return o; }); }
    if (more.grade) { const seen = new Set();
      st.traverse((o) => { if (!o.isMesh || (o.isInstancedMesh && o.instanceMatrix.usage === 35048)) return;
        for (const m of [].concat(o.material)) { const glass = m && m.transparent && m.opacity < 1 && m.color && o.name !== "film-set"; // the screen doors' and the train's glass is graded too
          if (!m || seen.has(m) || m === lamp || !m.color || (!glass && (m.type === "MeshBasicMaterial" || m.toneMapped === false))) continue; seen.add(m);
          if (m.emissive && m.emissiveIntensity >= 1 && m.emissive.getHex() !== 0) continue; // a lamp of the site's
          m.color.multiplyScalar(more.grade); if (m.emissive) m.emissiveIntensity *= more.grade; } }); k.state.graded = seen.size; }
    for (let z = b.min.z + 1; z < b.max.z - 1; z += 2.4) box(tr, lamp, (b.min.x + b.max.x) / 2 - 0.1, (b.min.x + b.max.x) / 2 + 0.1, b.max.y - 0.03, b.max.y, z, z + 1.4);
  `); }
