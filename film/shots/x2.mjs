// x2: Korea day to night (transition #10) and into the subway, one unbroken straight line. Frame 0 is korea-day's
// last pose (position, look, FOV 68, 9 m/s east and 3.33 m/s down, hour 16); the line is held with no turn until
// the lens is IN.above over the paving, IN.back before the top step of a Line 5 entrance that opens west: the cut
// to the station's street stair, already going down in the same direction.
// Film-only (allowed by the director): the entrance is a copy of the district's own (world/korea/KoreaModernSeoul
// "Subway entrance", same boxes and colours, turned to open west) with a Line 5 totem, paving, handrails and
// street lamps. The sun drops in sixteenth steps and the district's lights switch on ahead of the lens.
import { check } from "../harness/steady.mjs";
import { koreaFlight, HANDLE } from "./_korea_night.mjs";
import { lapse, lapsePrep, BEAT } from "./_lapse.mjs";
import j5, { IN, VH } from "./j5.mjs";
import { STAIR_SRC, hubMatrix, toHub } from "./_stairwell.mjs";

export const POSE = { pos: [28.767, 8.57, 12], look: [0.934, -0.357, 0], vel: [9, -3.33, 0], fov: 68 };
export const GROUND = Number(process.env.X2_GROUND ?? 0.2);
const T_END = (POSE.pos[1] - GROUND - IN.above) / -POSE.vel[1];      // seconds to the in pose of the station shot
export const FRAMES = 2 * Math.round(T_END * 30);                     // 60 Hz frames
const END_X = POSE.pos[0] + POSE.vel[0] * (FRAMES / 60);
export const ENT = { x: +(END_X + IN.back + 1.48 - 0.5 + 4.9).toFixed(3), z: 12, y: GROUND }; // entrance centre; its top step is 1.48 m toward the lens
export const EXT = 8; // 60 Hz frames past the mouth: the line carries on under the lintel into the stairwell (film 61-64)
// One extra bar (56 film frames) for the photo booth. The look never turns. The lens flies the locked line at the
// locked speed until it is past the pavilion roof (HOLD0), eases to SLOW, and is back at the locked speed RUNIN
// frames before the end (60 Hz frames). The street is MORE metres longer than the locked line allows, so between
// x = 41 and 50 the descent is spread over that much more ground (it never stops or rises); the entrance stands
// MORE further east and the lens enters its stair on the locked slope and speed, as before.
export const BAR = 112, EXT2 = 24, TOTAL = FRAMES + BAR + EXT2, BOOTH_BAR = [56, 111], MORE = 4.9, HAND = FRAMES + BAR;
// From HAND (film 117, the station shot's in pose) the lens is on the station shot's own table, carried into the
// hub: the same line, speed and lens down the stairwell, so any frame after it can be the join.
const EASE = 40, HOLD0 = 60, RUNIN = 12, VR = VH / Math.hypot(...POSE.vel), M2 = MORE - 0.5, LINE = FRAMES + (M2 / POSE.vel[0]) * 60; // LINE: the way to the in pose in 60 Hz frames at the locked speed
const LAT = Number(process.env.X2_LAT ?? 3), LAT_X = [POSE.pos[0], 37, 42, 48.5], PAN = (Number(process.env.X2_PAN ?? 0) * Math.PI) / 180, PAN_X = [30, 36, 40, 46]; // PAN: the lens also turns this far right (south) over the roof and back // metres the line steps south around the pavilion roof: out by LAT_X[1], back between LAT_X[2] and LAT_X[3]
const speedFor = (SLOW) => (f) => { const e = (u, to) => SLOW + (to - SLOW) * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u))));
  return f < HOLD0 ? 1 : f < HOLD0 + EASE ? e((f - HOLD0) / EASE, 1) : f > HAND - RUNIN ? VR : f > HAND - RUNIN - EASE ? e((HAND - RUNIN - f) / EASE, VR) : SLOW; };
const run = (sp, n) => { const a = [0]; for (let f = 1; f <= n; f++) a.push(a[f - 1] + (sp(f - 1) + sp(f)) / 2); return a; };
let sLo = 0.05, sHi = 1; for (let i = 0; i < 60; i++) { const m = (sLo + sHi) / 2; if (run(speedFor(m), HAND)[HAND] < LINE) sLo = m; else sHi = m; }
export const SLOW = (sLo + sHi) / 2;
const N = TOTAL + HANDLE + 2, along = run(speedFor(SLOW), HAND);
const eased = (x) => { const u = Math.min(1, Math.max(0, (x - 41) / 9)); return x - M2 * u * u * (3 - 2 * u); };
const ss = (u) => { const v = Math.min(1, Math.max(0, u)); return v * v * v * (v * (6 * v - 15) + 10); };
const lat = (x) => LAT * ss((x - LAT_X[0]) / (LAT_X[1] - LAT_X[0])) * (1 - ss((x - LAT_X[2]) / (LAT_X[3] - LAT_X[2])));
const line = (f) => { const x = POSE.pos[0] + (POSE.vel[0] * along[f]) / 60; return [x, POSE.pos[1] + (POSE.vel[1] / POSE.vel[0]) * (eased(x) - POSE.pos[0]), POSE.pos[2] + lat(x)]; };
const J0 = j5.table[0].pos, PIN = line(HAND), TOP_X = PIN[0] - (20.9 - J0[2]), STREET = PIN[1] - J0[1] + 6.4; // where the well's top edge and street level stand in the hub
export const WELL_M = hubMatrix(TOP_X, STREET, POSE.pos[2]);
const table = Array.from({ length: N + 1 }, (_, f) => { if (f >= HAND) { const c = j5.table[Math.min(j5.table.length - 1, f - HAND)]; return { pos: toHub(c.pos, TOP_X, STREET, POSE.pos[2]), target: toHub(c.target, TOP_X, STREET, POSE.pos[2]), fov: POSE.fov, roll: 0, near: 0.1 }; }
  const p = line(f), an = PAN * ss((p[0] - PAN_X[0]) / (PAN_X[1] - PAN_X[0])) * (1 - ss((p[0] - PAN_X[2]) / (PAN_X[3] - PAN_X[2]))), look = [POSE.look[0] * Math.cos(an), POSE.look[1], POSE.look[0] * Math.sin(an)]; return { pos: p, target: p.map((v, c) => v + look[c] * 8), fov: POSE.fov, roll: 0, near: 0.1 }; });
table.lint = check(table, 60, undefined, "x2");

const LAPSE = { smooth: true, h0: 16, h1: 21.5, bar: 14 * (BEAT / 4), on0: 2 * (BEAT / 4), step: BEAT / 4, groups: 12, box: [20, 80, -14, 38], order: [1, 0],
  off: [0.35, 0.08, 0], on: [1.5, 1.7, 1.5], tint: 0.6,
  pool: { r: 3, y: GROUND + 0.04, front: [0, 1.6], gain: 0.55, max: 50, hues: ["#ff2d95", "#19e3ff", "#ffb020", "#9d4dff", "#35ff7a", "#ff4a2e"] } };

// The entrance and its street, built once. Local (dx, dz) of the site's entrance maps to world (x - dz, z + dx).
// The end of the food market's eave row (x 38.5-44, z 10.5-12.9, y 3.2-3.4) lies on the lens' line and smeared across
// one frame; those pieces are taken out for the whole shot.
const CLEAR = `{ const M = new T.Matrix4(), V = new T.Vector3(), Z = new T.Matrix4().makeScale(0, 0, 0); S.updateMatrixWorld(true); S.traverse((o) => { if (!o.isInstancedMesh || (o.name || o.parent?.name) !== "korea-food-market") return; let n = 0;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); V.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); if (V.x > 38.5 && V.x < 44 && V.z > 10.5 && V.z < 12.9) { o.setMatrixAt(i, Z); n++; } } if (n) o.instanceMatrix.needsUpdate = true; }); }
`;
const PROBE = `{ const out = [], B = new T.Box3(), M = new T.Matrix4(), box = new T.Box3(new T.Vector3(...${process.env.X2_PBOX || "[42, 0.4, 6, 57, 9, 15]"}.slice(0, 3)), new T.Vector3(...${process.env.X2_PBOX || "[42, 0.4, 6, 57, 9, 15]"}.slice(3))); S.updateMatrixWorld(true);
  S.traverse((o) => { if (!o.isMesh || !o.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const one = (i) => { B.copy(o.geometry.boundingBox); if (i != null) { o.getMatrixAt(i, M); B.applyMatrix4(M); } B.applyMatrix4(o.matrixWorld); const sz = B.getSize(new T.Vector3()); if (sz.x > 12 || sz.z > 12 || sz.y < 0.5 || !B.intersectsBox(box)) return; const c = B.getCenter(new T.Vector3()), key = (o.name || o.parent?.name || o.type) + (i != null ? "#" : ""); const e = out.find((q) => q[0] === key && Math.hypot(q[1] - c.x, q[2] - c.z) < 2.5); if (e) e[4]++; else out.push([key, +c.x.toFixed(1), +c.z.toFixed(1), +B.max.y.toFixed(1), 1]); };
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) one(i); else one(); });
  setTimeout(() => { throw new Error("PROBE " + JSON.stringify(out)); }, 0); }`;
// The photo booth: the district's own booth (world/PhotoBooth, every mesh of it, same geometry and materials) drawn a
// second time beside the lens' line, opening toward the lens. Film-only: the flash (four hard one-frame lights on four
// consecutive sixteenths of the bar, on the booth mouth and the paving in front of it only), and the strip: the site's own drawStrip
// (core/photoStrip) on a card that comes down out of a slot on the booth's near post. Each flash puts what the lens
// sees at that moment into the next frame of the strip.
const B = { at: [ENT.x - 5.5, GROUND, 9.3], yaw: -1.224, home: [12, 0, -16.9], flash: [2, 3, 4, 5].map((i) => Math.floor(BOOTH_BAR[0] + (i * BEAT) / 8 + 0.5)), drop: [76, 85] };
export const FLASH = B.flash;
const BOOTH = `{ const b = ${JSON.stringify(B)}, st = k.state, bg = new T.Group(); bg.name = "film-booth"; S.add(bg); S.updateMatrixWorld(true);
  const place = new T.Matrix4().makeTranslation(b.at[0], b.at[1], b.at[2]).multiply(new T.Matrix4().makeRotationY(b.yaw)), X = place.clone().multiply(new T.Matrix4().makeTranslation(-b.home[0], -b.home[1], -b.home[2]));
  const box = new T.Box3(new T.Vector3(b.home[0] - 1.75, -0.1, b.home[2] - 1.6), new T.Vector3(b.home[0] + 1.75, 3.5, b.home[2] + 1.7)), bb = new T.Box3(), src = [];
  S.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.parent === g || !o.visible) return; bb.setFromObject(o); if (!bb.isEmpty() && box.containsBox(bb)) src.push(o); });
  for (const o of src) { const c = new T.Mesh(o.geometry, o.material); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(X, o.matrixWorld); c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.frustumCulled = false; c.renderOrder = o.renderOrder; bg.add(c); }
  st.boothMeshes = src.length;
  const loc = new T.Group(); loc.matrixAutoUpdate = false; loc.matrix.copy(place); bg.add(loc);
  const glow = (w, h, hex, op) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide }));
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; { const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128); }
  const mouth = glow(2.9, 2.3, "#eef4ff", 0.085); mouth.position.set(0, 1.4, 1.42); const inner = glow(2.6, 2.4, "#ffffff", 0.115); inner.position.set(0, 1.5, -0.9);
  const pave = glow(5.2, 4.2, "#dfe9ff", 0.09); pave.material.map = new T.CanvasTexture(cv); pave.rotation.x = -Math.PI / 2; pave.position.set(0, 0.05, 3.1);
  const fl = [mouth, inner, pave]; for (const o of fl) { o.visible = false; o.renderOrder = 30; o.frustumCulled = false; loc.add(o); } st.flash = fl;
  const slot = new T.Mesh(new T.BoxGeometry(0.5, 0.12, 0.1), new T.MeshStandardMaterial({ color: "#263a45", roughness: 0.8 })); slot.position.set(1.5, 2.3, 1.47); loc.add(slot);
  const sc = document.createElement("canvas"); sc.width = 360; sc.height = 1128; const sx = sc.getContext("2d"); sx.fillStyle = "#ffffff"; sx.fillRect(0, 0, 360, 1128);
  const tex = new T.CanvasTexture(sc); tex.colorSpace = "srgb"; tex.anisotropy = 8; const W = 0.4, H = (W * 1128) / 360;
  const strip = new T.Mesh(new T.PlaneGeometry(W, H).translate(0, -H / 2, 0), new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, side: T.DoubleSide })); strip.position.set(1.5, 2.25, 1.53); strip.visible = false; strip.frustumCulled = false; loc.add(strip);
  const shots = [0, 1, 2, 3].map(() => { const c = document.createElement("canvas"); c.width = 328; c.height = 246; const x = c.getContext("2d"); x.fillStyle = "#c5d8e6"; x.fillRect(0, 0, 328, 246); return c; });
  st.booth = { b, strip, tex, sx, shots, lib: null, taken: -1 };
  import("/src/game/core/photoStrip.ts").then((m) => { st.booth.lib = m; });
  { const after = S.onAfterRender; S.onAfterRender = function (...a) { after.apply(this, a); const q = st.booth; if (q.want == null || a[2] !== __qa.camera || !q.lib) return; // the picture the lens has just made
      const cv = __qa.gl.domElement, h = cv.height, w = Math.round((h * 328) / 246); q.shots[q.want].getContext("2d").drawImage(cv, (cv.width - w) / 2, 0, w, h, 0, 0, 328, 246); q.want = null;
      q.lib.drawStrip(q.sx, q.shots, "white", "SEOUL", "LINE 5", [], "none"); q.tex.needsUpdate = true; }; }
  st.boothAt = (lx, lz) => [b.at[0] + lx * Math.cos(b.yaw) + lz * Math.sin(b.yaw), b.at[2] - lx * Math.sin(b.yaw) + lz * Math.cos(b.yaw)]; }
`;
const BOOTH_TICK = `{ const q = k.state.booth; if (q) { const film = Math.floor((f * 30) / fps + 1e-6), n = q.b.flash.indexOf(film), on = n >= 0;
  for (const o of k.state.flash) o.visible = on;
  if (on && q.taken < n) { q.taken = n; q.want = n; }
  const u = Math.min(1, Math.max(0, (t * 30 - q.b.drop[0]) / (q.b.drop[1] - q.b.drop[0]))), e = 1 - (1 - u) * (1 - u); q.strip.visible = u > 0;
  q.strip.scale.y = Math.max(0.001, e); q.tex.repeat.set(1, e); q.tex.offset.set(0, 0); } }
`;
const SET = `if (!k.state.ent) { k.state.ent = true; const T = window.__T, S = __qa.scene, E = ${JSON.stringify(ENT)}, g = new T.Group(); g.name = "film-entrance"; S.add(g);
  const lit = (hex) => new T.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0 });
  const add = (dx, y, dz, [w, h, d], hex, m) => { const o = new T.Mesh(new T.BoxGeometry(d, h, w), m || lit(hex)); o.position.set(E.x - dz, E.y - 0.2 + y, E.z + dx); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; };
  add(0, 0.185, 3.5, [9, 0.03, 14], "#4a4d55");                                               // paving up to the mouth
  for (let i = 0; i < 7; i++) add(0, 0.202, 9.6 - i * 2.1, [9, 0.006, 0.06], "#33363d");      // its joints
  add(0, 0.2, 2.2, [1.8, 0.012, 0.4], "#e2b93b");                                             // tactile strip before the top step
  for (const dx of [-1.0, 1.0]) add(dx, 0.5, 0, [0.2, 0.7, 3.6], "#9aa0a0");
  add(0, 0.5, -1.7, [2.2, 0.7, 0.2], "#9aa0a0");
  for (const dx of [-1.0, 1.0]) for (const dz of [-1.6, 1.6]) add(dx, 1.35, dz, [0.07, 1.7, 0.07], "#59606a");
  add(0, 2.22, 0, [2.4, 0.08, 3.8], "#56666e"); add(0, 2.29, 0, [2.2, 0.05, 3.6], "#8fb2bd");
    const sign = (label, w, h) => { const c = document.createElement("canvas"); c.width = 512; c.height = Math.round((512 * h) / w); const x = c.getContext("2d");
    x.fillStyle = "#23314f"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#7d5bbe"; x.beginPath(); x.arc(c.height / 2, c.height / 2, c.height * 0.36, 0, 7); x.fill();
    x.fillStyle = "#ffffff"; x.textBaseline = "middle"; x.textAlign = "center"; x.font = "bold " + Math.round(c.height * 0.5) + "px sans-serif"; x.fillText("5", c.height / 2, c.height / 2 + 2);
    x.textAlign = "left"; x.font = "bold " + Math.round(c.height * 0.52) + "px sans-serif"; x.fillText(label, c.height * 1.02, c.height / 2 + 2);
    const tex = new T.CanvasTexture(c); tex.colorSpace = "srgb"; tex.anisotropy = 8; return new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }); };
  const face = (dx, y, dz, w, h, m) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.rotation.y = -Math.PI / 2; o.position.set(E.x - dz, E.y - 0.2 + y, E.z + dx); o.frustumCulled = false; g.add(o); return o; };
  const lights = (k.state.lights = []);
  add(0, 2.62, 1.86, [2.5, 0.5, 0.1], "#23314f"); lights.push([face(0, 2.62, 1.92, 2.4, 0.42, sign("\\uC9C0\\uD558\\uCCA0  Subway", 2.4, 0.42)), 4]);  // the sign over the mouth
  add(-1.9, 1.25, 2.6, [0.1, 2.5, 0.1], "#59606a"); add(-1.9, 2.5, 2.6, [0.95, 0.42, 0.1], "#23314f"); lights.push([face(-1.9, 2.5, 2.66, 0.9, 0.34, sign("\\uC9C0\\uD558\\uCCA0", 0.9, 0.34)), 6]); // Line 5 totem
  { const m = new T.MeshBasicMaterial({ color: "#c9b184", toneMapped: false, fog: false }); const o = add(0, 2.165, 0.3, [0.5, 0.03, 2.4], null, m); lights.push([o, 5]); } // canopy light
  // street lamps either side of the approach, switched on one pair per sixteenth, nearest first
  [[-3.6, 10.4], [5.6, 10.4], [5.6, 6.2], [-3.6, 2.2], [3.6, 2.2]].forEach(([dx, dz], i) => { add(dx, 1.7, dz, [0.09, 3.4, 0.09], "#3c4047"); add(dx * 0.93, 3.4, dz, [0.6, 0.06, 0.09], "#3c4047");
    const head = add(dx * 0.86, 3.33, dz, [0.34, 0.08, 0.2], null, new T.MeshBasicMaterial({ color: "#ffe2a8", toneMapped: false, fog: false }));
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const pool = new T.Mesh(new T.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: "#ffc978", transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    pool.position.set(E.x - dz, E.y + 0.03, E.z + dx * 0.86); pool.renderOrder = 5; pool.frustumCulled = false; g.add(pool);
    lights.push([head, 1 + (i >> 1)], [pool, 1 + (i >> 1)]); });
  add(0, 0.185, 14, [9, 0.03, 7], "#4a4d55"); for (let i = 0; i < 4; i++) add(0, 0.202, 11.7 + i * 2.1, [9, 0.006, 0.06], "#33363d"); // the paving carried back past the booth
  // The stair itself. The terrain cannot be cut, so the mouth's rectangle is drawn first as a depth-only hole
  // (far depth where nothing stands in front of it) and the stair well, which is under the ground, after it.
  { const hole = new T.Mesh(new T.PlaneGeometry(3.08, 1.78).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = " + (__qa.gl.capabilities.reversedDepthBuffer || __qa.gl.capabilities.reverseDepthBuffer ? "0.0" : "1.0") + "; }", colorWrite: false }));
    hole.material.depthFunc = T.AlwaysDepth; hole.position.set(E.x + 0.06, E.y + 0.012, E.z); hole.renderOrder = 20; hole.frustumCulled = false; g.add(hole);
    const flat = (hex) => new T.MeshBasicMaterial({ color: hex, toneMapped: false, fog: false });
    // The stairwell (film-only, _stairwell.mjs): the same lit well the station shot draws over its own street stair,
    // so the two renders join on a frame that sees nothing else. While the lens is outside, the mouth is the hole
    // above; once it is over the top step the whole frame's depth is cleared before the well is drawn.
    ${STAIR_SRC} const well = filmStairwell(T, 21); well.matrixAutoUpdate = false; well.matrix.fromArray(${JSON.stringify(WELL_M)}); well.matrixWorldNeedsUpdate = true; g.add(well);
    const clear = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: hole.material.fragmentShader, colorWrite: false }));
    clear.material.depthFunc = T.AlwaysDepth; clear.renderOrder = 20.5; clear.frustumCulled = false; clear.visible = false; g.add(clear); k.state.clear = clear; k.state.hole = hole; }
  // The kiosk is closed in above its parapets and behind (dark glass outside, unlit tile inside), so that once the
  // lens is under the lintel the stairwell is all there is.
  for (const dx of [-1.0, 1.0]) add(dx, 1.52, 0, [0.06, 1.34, 3.6], "#2c3a4c"); add(0, 1.52, -1.7, [2.2, 1.34, 0.06], "#2c3a4c"); // the kiosk's dark glass outside; inside it is the stairwell's lining
  ${CLEAR}
  ${process.env.X2_PROBE ? PROBE : ""}
  ${BOOTH}
  // Villagers on their way down: a film-only draw of the site's own villager rig (character/CharacterRig RigBatch,
  // the district's own people and outfits), placed and posed from the film time alone, so every render run and every
  // resumed chunk draws the same people in the same step. Past the top step they follow the stair down.
  { const st = k.state, R = window.__rig, SPOTS = [[-0.6, 5.7], [0.55, 5.1], [-0.5, 4.5], [0.65, 3.9], [-0.6, 3.3], [0.55, 2.7], [-0.5, 2.1], [0.6, 1.5]], INSIDE = [[-0.42, 0.25], [0.42, 0.1]];
    const crowd = R.state.activeNpcCrowd("korea"), N = SPOTS.length + INSIDE.length, cast = Array.from({ length: N }, (_, j) => crowd[(3 + j * 7) % crowd.length]);
    const looks = cast.map((e) => R.wardrobe.lookFor(e.npc)), batch = new R.rig.RigBatch(looks, "high"), geo = R.kit.rigGeometries("high", false);
    for (const kind of R.kit.KINDS) { if (!(batch.capacity[kind] > 0)) continue; const m = new T.InstancedMesh(geo[kind], R.kit.rigKindMaterial(kind), batch.capacity[kind]);
      m.name = "film-crowd"; m.frustumCulled = false; m.castShadow = !R.kit.NO_CAST.has(kind); m.receiveShadow = true; m.userData.noBake = true; m.renderOrder = 22; m.count = 0; batch.meshes[kind] = m; S.add(m); }
    const HZ = 480, PRE = HZ, SP = 1.2, base = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    let gaits = null, steps = 0, poses = [];
    const before = S.onBeforeRender;
    S.onBeforeRender = function (...a) { before.apply(this, a); { const cx = a[2] && a[2].position ? a[2].position.x : 0; st.clear.visible = cx >= ${TOP_X.toFixed(3)}; st.hole.visible = !st.clear.visible; if (!st.grass) { st.grass = []; S.traverse((o) => { if (o.name && o.name.startsWith("env-grass")) st.grass.push(o); }); } for (const o of st.grass) o.visible = !st.clear.visible; } const now = st.t || 0, want = Math.round(now * HZ) + PRE;
      if (!st.rebased) { st.rebased = true; // every run starts the site's own clocks and its strolling villagers from the same state, whatever the load took
        const rs = S.__r3f && S.__r3f.root && S.__r3f.root.getState && S.__r3f.root.getState(); if (rs && rs.clock) rs.clock.elapsedTime = 100 + now; st.clockSet = !!(rs && rs.clock);
        R.life.lifeSignals.clock = 100 + now; R.env.envUniforms.uEnvTime.value = 100 + now;
        const fresh = R.npcs.createNpcActors(), all = R.state.npcActors; all.forEach((ac, i) => { const { leader, ...rest } = fresh[i]; Object.assign(ac, rest); });
        for (let i = 0; i < 1200; i++) for (const e of crowd) R.npcs.stepNpc(e.actor, e.npc, 1 / 60, [1e5, 1e5], false, false, "korea"); }
      if (!gaits || want < steps) { gaits = cast.map((_, j) => R.gait.createGait(11 + j * 37)); steps = 0; } // the walk is a function of the time: always stepped from the same start in the same steps
      for (; steps < want || !poses.length; steps++) cast.forEach((e, j) => { const sc = 0.67 * e.actor.scale, walks = j < SPOTS.length;
        poses[j] = R.gait.stepGait(gaits[j], 1 / HZ, walks ? SP / sc : 0, 0, walks ? Math.PI / 2 : ${B.yaw}, walks ? { forceWalk: true } : {}); });
      cast.forEach((e, j) => { const sc = 0.67 * e.actor.scale;
        if (j < SPOTS.length) { const [dx, dz] = SPOTS[j], x = E.x - dz + SP * (now - ${(242 / 60).toFixed(3)}), drop = Math.max(0, x - ${TOP_X.toFixed(3)}) * 0.5926;
          at.set(x, 0.2 - drop, E.z + dx); turn.setFromAxisAngle(up, Math.PI / 2); }
        else { const [bx, bz] = st.boothAt(...INSIDE[j - SPOTS.length]); at.set(bx, 0.3, bz); turn.setFromAxisAngle(up, ${B.yaw}); }
        base.compose(at, turn, size.setScalar(sc)); batch.write(j, poses[j], base, looks[j]); });
      batch.commit(N); }; }
  for (const [o] of lights) { o.userData.hex = o.material.color.getHex(); }
}
k.state.t = t;
${BOOTH_TICK}
{ const F = Math.max(0, (f * 60) / fps), n = Math.floor(F / ${BEAT / 4} + 1e-6);
  for (const [o, s] of k.state.lights) { const on = n >= s; if (o.geometry.type === "CircleGeometry") o.visible = on; else o.material.color.setHex(o.userData.hex).multiplyScalar(on ? 1 : 0.22); } }
`;
const lap = lapse(LAPSE), set = new Function("t", "f", "fps", "k", SET);
const crowdPrep = async (page) => { await lapsePrep(page); // the site's own villager rig modules, loaded before the clock is frozen
  await page.evaluate(`(async () => { const [rig, kit, gait, wardrobe, state, npcs, life, env] = await Promise.all(["/src/game/world/character/CharacterRig.tsx", "/src/game/world/character/rig.ts", "/src/game/world/character/locomotion.ts", "/src/game/world/character/wardrobe.ts", "/src/game/core/npcState.ts", "/src/game/core/npcs.ts", "/src/game/core/life.ts", "/src/game/world/env/uniforms.ts"].map((u) => import(u))); window.__rig = { rig, kit, gait, wardrobe, state, npcs, life, env }; })()`); };
const shot = koreaFlight({ id: "x2", frames: TOTAL, table, hour: 21.5, prep: crowdPrep, tick: new Function("t", "f", "fps", "k", `(${lap.toString()})(t, f, fps, k); (${set.toString()})(t, f, fps, k);`) });
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
shot.fullPre = (f) => f >= B.flash[0] - 1 && f <= B.flash[3] + 1; // the strip's four pictures are made on these frames
export default shot;
