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
import { IN } from "./j5.mjs";

export const POSE = { pos: [28.767, 8.57, 12], look: [0.934, -0.357, 0], vel: [9, -3.33, 0], fov: 68 };
export const GROUND = Number(process.env.X2_GROUND ?? 0.2);
const T_END = (POSE.pos[1] - GROUND - IN.above) / -POSE.vel[1];      // seconds to the in pose of the station shot
export const FRAMES = 2 * Math.round(T_END * 30);                     // 60 Hz frames
const END_X = POSE.pos[0] + POSE.vel[0] * (FRAMES / 60);
export const ENT = { x: +(END_X + IN.back + 1.48).toFixed(3), z: 12, y: GROUND }; // entrance centre; its top step is 1.48 m toward the lens
export const EXT = 8; // 60 Hz frames past the mouth: the line carries on under the lintel into the stairwell (film 61-64)
const N = FRAMES + EXT + HANDLE + 2;
const table = Array.from({ length: N + 1 }, (_, f) => { const p = POSE.pos.map((v, c) => v + (POSE.vel[c] * f) / 60);
  return { pos: p, target: p.map((v, c) => v + POSE.look[c] * 8), fov: POSE.fov, roll: 0, near: 0.1 }; });
table.lint = check(table, 60, undefined, "x2");

const LAPSE = { h0: 16, h1: 21.5, bar: 14 * (BEAT / 4), on0: 2 * (BEAT / 4), step: BEAT / 4, groups: 12, box: [20, 80, -14, 38], order: [1, 0],
  off: [0.35, 0.08, 0], on: [1.5, 1.7, 1.5], tint: 0.6,
  pool: { r: 3, y: GROUND + 0.04, front: [0, 1.6], gain: 0.55, max: 50, hues: ["#ff2d95", "#19e3ff", "#ffb020", "#9d4dff", "#35ff7a", "#ff4a2e"] } };

// The entrance and its street, built once. Local (dx, dz) of the site's entrance maps to world (x - dz, z + dx).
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
  add(1.9, 1.25, 2.6, [0.1, 2.5, 0.1], "#59606a"); add(1.9, 2.5, 2.6, [0.95, 0.42, 0.1], "#23314f"); lights.push([face(1.9, 2.5, 2.66, 0.9, 0.34, sign("\\uC9C0\\uD558\\uCCA0", 0.9, 0.34)), 6]); // Line 5 totem
  { const m = new T.MeshBasicMaterial({ color: "#c9b184", toneMapped: false, fog: false }); const o = add(0, 2.165, 0.3, [0.5, 0.03, 2.4], null, m); lights.push([o, 5]); } // canopy light
  // street lamps either side of the approach, switched on one pair per sixteenth, nearest first
  [[-3.6, 10.4], [3.6, 10.4], [-3.6, 6.2], [3.6, 6.2], [-3.6, 2.2], [3.6, 2.2]].forEach(([dx, dz], i) => { add(dx, 1.7, dz, [0.09, 3.4, 0.09], "#3c4047"); add(dx * 0.93, 3.4, dz, [0.6, 0.06, 0.09], "#3c4047");
    const head = add(dx * 0.86, 3.33, dz, [0.34, 0.08, 0.2], null, new T.MeshBasicMaterial({ color: "#ffe2a8", toneMapped: false, fog: false }));
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const pool = new T.Mesh(new T.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: "#ffc978", transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    pool.position.set(E.x - dz, E.y + 0.03, E.z + dx * 0.86); pool.renderOrder = 5; pool.frustumCulled = false; g.add(pool);
    lights.push([head, 1 + (i >> 1)], [pool, 1 + (i >> 1)]); });
  // The stair itself. The terrain cannot be cut, so the mouth's rectangle is drawn first as a depth-only hole
  // (far depth where nothing stands in front of it) and the stair well, which is under the ground, after it.
  { const hole = new T.Mesh(new T.PlaneGeometry(3.08, 1.78).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = " + (__qa.gl.capabilities.reversedDepthBuffer || __qa.gl.capabilities.reverseDepthBuffer ? "0.0" : "1.0") + "; }", colorWrite: false }));
    hole.material.depthFunc = T.AlwaysDepth; hole.position.set(E.x + 0.06, E.y + 0.012, E.z); hole.renderOrder = 20; hole.frustumCulled = false; g.add(hole);
    const flat = (hex) => new T.MeshBasicMaterial({ color: hex, toneMapped: false, fog: false });
    const pit = (dx, y, dz, [w, h, d], hex) => { const o = add(dx, y, dz, [w, h, d], null, flat(hex)); o.castShadow = o.receiveShadow = false; o.renderOrder = 21; return o; };
    const RUN = 0.36, RISE = 0.2, NS = 16, top = 1.48, sh = (hex, v) => "#" + new T.Color(hex).multiplyScalar(v).getHexString();
    for (let i = 0; i < NS; i++) { const v = 0.5 - 0.36 * (i / (NS - 1)), y = 0.2 - RISE * (i + 1), dz = top - RUN * (i + 0.5);
      pit(0, y - 0.5, dz, [1.8, 1.0, RUN], sh("#59627a", v)); pit(0, y + 0.002, dz + RUN / 2 - 0.03, [1.8, 0.004, 0.06], sh("#b08f33", v)); pit(0, y + RISE / 2, dz - RUN / 2 + 0.005, [1.8, RISE, 0.01], sh("#39415a", v)); }
    const zb = top - RUN * NS, yb = 0.2 - RISE * NS;
    pit(0, yb - 0.5, zb - 4, [1.8, 1.0, 8], "#0d111d"); pit(0, yb + 0.003, zb - 0.35, [1.8, 0.006, 0.4], "#3d3417");            // landing, tactile strip
    pit(0, yb + 1.6, zb - 8, [1.8, 3.4, 0.1], "#080b14"); pit(0, yb + 2.2, zb - 7.94, [1.3, 0.36, 0.02], "#2a2046");               // end wall, the line's band
    for (const dx of [-0.95, 0.95]) { pit(dx, -1.5, -3.2, [0.1, 3.6, 10.2], "#141a2a"); pit(dx * 0.945, -1.1, -3.2, [0.012, 0.14, 10.2], "#4a3a78"); // tiled side walls, the line's stripe
      for (let j = 0; j < 12; j++) pit(dx * 0.945, -1.5, 1.6 - j * 0.85, [0.012, 3.6, 0.02], "#2a3350");
      const rail = pit(dx * 0.86, -0.72, -1.4, [0.04, 0.04, 6.1], "#6b7488"); rail.rotation.z = -Math.atan(RISE / RUN); }
    pit(0, 0.0, -5.3, [1.8, 0.3, 7.2], "#0a0d16");                                                                                   // the street above the concourse
    for (let j = 0; j < 3; j++) pit(0, -0.16, -2.6 - j * 2.2, [0.16, 0.02, 1.3], "#3a3a4a"); }
  // Villagers on their way down: copies of the district's own walkers (moving ones), each carried from wherever the
  // site has it now to a place on the approach that depends only on the time, turned east; past the top step they
  // follow the stair down.
  { const st = k.state, M = new T.Matrix4(), X = new T.Matrix4(), V = new T.Vector3(), C = new T.Color(), SPOTS = [[-0.5, 4.6], [0.5, 3.4], [-0.45, 2.0], [0.55, 0.9], [-0.5, -0.4], [0.45, -1.5], [0.6, 6.2]];
    const before = S.onBeforeRender; let age = 0, rigs = [], src = null, first = null, t0 = 0;
    const scan = () => { const pts = []; for (const m of rigs) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); if (M.elements[0] === 0 && M.elements[5] === 0) continue; V.setFromMatrixPosition(M).applyMatrix4(m.matrixWorld); pts.push([V.x, V.z, m, i]); } return pts; };
    S.onBeforeRender = function (...a) { before.apply(this, a); const now = st.t || 0;
      if (age-- <= 0) { age = 30; rigs = []; S.traverse((o) => { if (o.isInstancedMesh && o.name !== "film-crowd" && o.instanceMatrix.usage === 35048 && o.geometry.type !== "BoxGeometry" && o.geometry.type !== "PlaneGeometry") rigs.push(o); }); }
      const pts = scan();
      if (!first) { first = []; t0 = now; for (const p of pts) if (!first.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.7)) first.push([p[0], p[1]]); return; }
      if (!src && now - t0 >= 0.15) { // walkers that have moved since the first render, away from the lens' line
        src = []; const cen = (c) => { const near = pts.filter((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 1.0); return near.length ? [near.reduce((s, p) => s + p[0], 0) / near.length, near.reduce((s, p) => s + p[1], 0) / near.length] : null; };
        for (const c of first) { const at = cen(c); if (!at) continue; const d = [at[0] - c[0], at[1] - c[1]], l = Math.hypot(...d); if (l < 0.06 || l > 0.9 || Math.abs(at[1] - E.z) < 5) continue;
          if (src.some((q) => Math.hypot(q.c[0] - at[0], q.c[1] - at[1]) < 2.5)) continue; src.push({ c: at, turn: Math.atan2(d[1], d[0]) }); if (src.length === SPOTS.length) break; }
        st.villagers = src.length; }
      if (!src || !src.length) return;
      for (const q of src) { const near = pts.filter((p) => Math.hypot(p[0] - q.c[0], p[1] - q.c[1]) < 0.8); if (near.length) q.c = [near.reduce((s, p) => s + p[0], 0) / near.length, near.reduce((s, p) => s + p[1], 0) / near.length]; q.near = near;
        if (!q.h) q.h = [now, q.c]; else if (now - q.h[0] >= 0.25) { const d = [q.c[0] - q.h[1][0], q.c[1] - q.h[1][1]]; if (Math.hypot(...d) > 0.05) q.turn = Math.atan2(d[1], d[0]); q.h = [now, q.c]; } } // its heading, as it turns
      const counts = new Map();
      SPOTS.forEach(([dx, dz], j) => { const q = src[j % src.length], x = E.x - dz + 1.2 * (now - 2), drop = Math.max(0, x - (E.x - 1.48)) * (0.2 / 0.36);
        X.makeTranslation(x, -drop, E.z + dx).multiply(new T.Matrix4().makeRotationY(q.turn)).multiply(new T.Matrix4().makeTranslation(-q.c[0], 0, -q.c[1]));
        for (const [, , m, i] of q.near || []) { let c = m.userData.filmCrowd;
          if (!c) { c = m.userData.filmCrowd = new T.InstancedMesh(m.geometry, m.material, 128); c.name = "film-crowd"; c.frustumCulled = false; c.castShadow = m.castShadow; c.renderOrder = 22; c.instanceMatrix.setUsage(35044); S.add(c); }
          const k2 = counts.get(c) || 0; m.getMatrixAt(i, M); c.setMatrixAt(k2, new T.Matrix4().multiplyMatrices(X, new T.Matrix4().multiplyMatrices(m.matrixWorld, M))); if (m.instanceColor) { m.getColorAt(i, C); c.setColorAt(k2, C); } counts.set(c, k2 + 1); } });
      for (const m of rigs) { const c = m.userData.filmCrowd; if (!c) continue; c.count = counts.get(c) || 0; c.instanceMatrix.needsUpdate = true; if (c.instanceColor) c.instanceColor.needsUpdate = true; } }; }
  for (const [o] of lights) { o.userData.hex = o.material.color.getHex(); }
}
k.state.t = t;
{ const F = Math.max(0, (f * 60) / fps), n = Math.floor(F / ${BEAT / 4} + 1e-6);
  for (const [o, s] of k.state.lights) { const on = n >= s; if (o.geometry.type === "CircleGeometry") o.visible = on; else o.material.color.setHex(o.userData.hex).multiplyScalar(on ? 1 : 0.22); } }
`;
const lap = lapse(LAPSE), set = new Function("t", "f", "fps", "k", SET);
const shot = koreaFlight({ id: "x2", frames: FRAMES + EXT, table, hour: 21.5, prep: lapsePrep, tick: new Function("t", "f", "fps", "k", `(${lap.toString()})(t, f, fps, k); (${set.toString()})(t, f, fps, k);`) });
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
