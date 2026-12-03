// Film-only scene corrections for the stanford shots, injected into the page at capture time (owner: "Even though
// on website it's not like that we can do some edits like that for the video"). Nothing here touches src/.
// Each export is page source for a function (f) => void, f = 60 fps frame index, called every frame before render.
//
// Shared kit: flat boxes built from a cloned scene geometry/material (the page exposes no THREE namespace).
const kit = `
  const S = __qa.scene; S.updateMatrixWorld(true);
  let seed = null; S.traverse((o) => { if (!seed && o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && o.geometry.attributes.position) seed = o; });
  const Mesh = seed.constructor;
  const F32 = seed.geometry.attributes.position.constructor;
  const mat = (hex, glow) => { const m = seed.material.clone(); m.map = null; m.vertexColors = false; m.transparent = false; m.opacity = 1; m.side = 2; m.roughness = 1; m.metalness = 0; m.envMapIntensity = 0;
    m.color.set(glow ? "#000000" : hex); m.emissive.set(glow ? hex : "#000000"); m.emissiveIntensity = 1; if (glow || hex === "#000000") m.fog = false; return m; };
  const box = (parent, c, s, m) => { const [w, h, d] = s.map((v) => v / 2), P = [];
    const q = (a, b, c2, d2) => P.push(...a, ...b, ...c2, ...a, ...c2, ...d2);
    const v = (i, j, k) => [i * w, j * h, k * d];
    q(v(-1,-1,1), v(1,-1,1), v(1,1,1), v(-1,1,1)); q(v(1,-1,-1), v(-1,-1,-1), v(-1,1,-1), v(1,1,-1));
    q(v(1,-1,1), v(1,-1,-1), v(1,1,-1), v(1,1,1)); q(v(-1,-1,-1), v(-1,-1,1), v(-1,1,1), v(-1,1,-1));
    q(v(-1,1,1), v(1,1,1), v(1,1,-1), v(-1,1,-1)); q(v(-1,-1,-1), v(1,-1,-1), v(1,-1,1), v(-1,-1,1));
    const g = seed.geometry.clone(); g.setIndex(null); for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); g.morphAttributes = {}; g.groups = [];
    g.setAttribute("position", new F32(new Float32Array(P), 3)); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new Mesh(g, m); o.position.set(...c); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.name = "film-fix"; parent.add(o); return o; };  const tris = (parent, P, m) => { const g = seed.geometry.clone(); g.setIndex(null); for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); g.morphAttributes = {}; g.groups = [];
    g.setAttribute("position", new F32(new Float32Array(P), 3)); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new Mesh(g, m); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.name = "film-fix"; parent.add(o); return o; };
  const flat = (hex) => { const m = mat(hex, true); m.toneMapped = false; m.fog = false; return m; };                 // unlit, exact colour
  const annulus = (r0, r1, y, n = 64) => { const P = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283185307, b = ((i + 1) / n) * 6.283185307, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    P.push(r0 * ca, y, r0 * sa, r1 * ca, y, r1 * sa, r1 * cb, y, r1 * sb, r0 * ca, y, r0 * sa, r1 * cb, y, r1 * sb, r0 * cb, y, r0 * sb); } return P; };
  const tube = (r, y0, y1, n = 64) => { const P = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283185307, b = ((i + 1) / n) * 6.283185307, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    P.push(r * ca, y0, r * sa, r * cb, y0, r * sb, r * cb, y1, r * sb, r * ca, y0, r * sa, r * cb, y1, r * sb, r * ca, y1, r * sa); } return P; };
`;
// s1+s2 (the tower alley route): three film-only prop edits, applied once before the first frame, so the line stays
// 1.3 m up and close to things without anything crossing the centre of frame as a solid bar.
//  - the arts building on the alley's west side (x 1.3..8.3, z 42..47.5) slides 1.3 m west, widening the alley from
//    1.7 m to 3 m, so its corner stays in the outer third at the entry;
//  - the palm at the alley mouth (10.8, 39.5) moves 3.5 m to the right of the line (its fronds crossed the lens at 1.7 m), and the palm at (10.7, 34.3) moves 4 m west, off the left edge of the descent to the title;
//  - the Oval lamps at (12.34, 35.63) and (27.66, 29.07) move 1.6 m further off the line, to the side they were already on.
// The island is one baked mesh, so a prop is found as the set of vertices connected (by shared position) to the ones
// inside a 0.35 m column at its foot, and those vertices are translated. The result is left in window.__fixLog.
// The site replaces the baked mesh's geometry during its own frame update (the edit was gone again after every stepped
// frame in film/scout/probe_dbg.mjs), so the edit cannot be applied once: the renderer's render call is wrapped, and
// before every draw each edited mesh is checked for the edited attribute; if it is gone, instances are put back and
// everything is applied again to the fresh geometry.
export const alleyFix = `(() => { let recs = null, inst0 = [], runs = 0; const S = __qa.scene;
  const live = (o) => { for (let a = o; a; a = a.parent) if (a === S) return true; return false; };
  let wrapped = false; const fx = () => { if (!wrapped) { wrapped = true; const gl = __qa.gl, r = gl.render; gl.render = (sc, cam) => { ensure(); return r(sc, cam); }; } ensure(); };
  const ensure = () => { if (recs && recs.every((r) => live(r.o) && r.o.geometry === r.g && r.g.attributes.position === r.q)) return;
  for (const r of recs || []) if (r.o.geometry === r.g && r.g.attributes.position === r.q) r.g.setAttribute("position", r.p0);
  for (const [o, i, m0] of inst0) { o.setMatrixAt(i, m0); o.instanceMatrix.needsUpdate = true; } inst0 = []; recs = []; runs++;
  S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V(), log = (window.__fixLog = [{ runs }]);
  let M = null; S.traverse((o) => { if (!M && o.isMesh) M = o.matrixWorld.constructor; }); const m = new M(), w = new M(), t = new M();
  const touched = new Map(), meshes = []; S.traverse((o) => { if (o.isMesh && o.geometry?.attributes.position && !o.isSkinnedMesh && o.visible) meshes.push(o); });
  const moveVerts = (o, ids, d) => { if (!touched.has(o)) { const p0 = o.geometry.attributes.position; o.geometry.setAttribute("position", p0.clone()); touched.set(o, p0); } const p = o.geometry.attributes.position, inv = o.matrixWorld.clone().invert(); for (const i of ids) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); v.x += d[0]; v.z += d[1]; v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); } };
  const moveInst = (o, test, d) => { let n = 0; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const inv = o.matrixWorld.clone().invert();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); o.geometry.boundingBox.clone().applyMatrix4(w).getCenter(v); if (!test(v)) continue;
      inst0.push([o, i, m.clone()]); t.makeTranslation(d[0], 0, d[1]); w.premultiply(t); m.multiplyMatrices(inv, w); o.setMatrixAt(i, m); n++; } if (n) o.instanceMatrix.needsUpdate = true; return n; };
  const shiftBox = (x0, x1, z0, z1, d) => { const test = (q) => q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1 && q.y > 0.25; let verts = 0, inst = 0;
    for (const o of meshes) { if (o.isInstancedMesh) { inst += moveInst(o, test, d); continue; } const p = o.geometry.attributes.position, ids = [];
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (test(v)) ids.push(i); } if (ids.length) { moveVerts(o, ids, d); verts += ids.length; } }
    log.push({ box: [x0, x1, z0, z1], d, verts, inst }); };
  const moveProp = (ax, az, d) => { let verts = 0, inst = 0, top = 0, wide = 0;
    for (const o of meshes) { if (o.isInstancedMesh) { inst += moveInst(o, (q) => Math.hypot(q.x - ax, q.z - az) < 0.6, d); continue; }
      const p = o.geometry.attributes.position, idx = o.geometry.index, loc = new Map(), ids = [], par = [], key = new Map(), seeds = [];
      const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const r = Math.hypot(v.x - ax, v.z - az); if (r > 3.5 || v.y < 0.04) continue;
        const n = ids.length; loc.set(i, n); ids.push(i); par.push(n); const k = Math.round(v.x * 400) + "," + Math.round(v.y * 400) + "," + Math.round(v.z * 400); if (key.has(k)) join(n, key.get(k)); else key.set(k, n);
        if (r < 0.35 && v.y > 0.3 && v.y < 2.4) seeds.push(n); }
      if (!seeds.length) continue; const tri = idx ? idx.count / 3 : p.count / 3, at = (j) => (idx ? idx.getX(j) : j);
      for (let f = 0; f < tri; f++) { const a = loc.get(at(f * 3)), b = loc.get(at(f * 3 + 1)), c = loc.get(at(f * 3 + 2)); if (a === undefined || b === undefined || c === undefined) continue; join(a, b); join(b, c); }
      const roots = new Set(seeds.map(find)), pick = []; for (let n = 0; n < ids.length; n++) if (roots.has(find(n))) { pick.push(ids[n]); v.fromBufferAttribute(p, ids[n]).applyMatrix4(o.matrixWorld); top = Math.max(top, v.y); wide = Math.max(wide, Math.hypot(v.x - ax, v.z - az)); }
      moveVerts(o, pick, d); verts += pick.length; }
    log.push({ prop: [ax, az], d, verts, inst, top: +top.toFixed(2), wide: +wide.toFixed(2) }); };
  shiftBox(1.3, 8.3, 41.98, 47.48, [-2.1, 0]);
  moveProp(10.8, 39.5, [2.9, 1.9]); moveProp(10.72, 34.3, [-4, -0.5]); moveProp(12.34, 35.63, [-1.15, -1.1]); moveProp(27.66, 29.07, [0.25, 1.6]);
  for (const [o, p0] of touched) { const g = o.geometry, q = g.attributes.position; q.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); recs.push({ o, g, q, p0 }); }
}; return fx; })()`;

export const both = (...fs) => `((F) => (f, x) => { for (const g of F) g(f, x); })([${fs.join(", ")}])`;

// IN half of transition #4 (film/POPUP.md): Home ends riding the train into a tunnel going dark; this sequence opens
// inside a tunnel, its far mouth small and bright at the vanishing point, growing until we burst out into the fall
// beside Hoover Tower (30 fps frames 0-7). FILM-ONLY geometry: the stanford world has no tunnel. A dark tube
// (radius 1.6 m) with ribs every 2 m, a floor, sleepers every 0.7 m and two rails lies along the lens axis; its mouth
// starts 12 m ahead and reaches the lens at table frame 16, so the walls, ribs and sleepers rush past (45 m/s).
// Drawn without depth test in a fixed order so the tower (0.45 m from the lens) cannot poke into the tunnel.
export const tunnelIn = `(() => { let st = null; return (f) => { const c = __film.cam; if (!c) return; if (!st) { ${kit}
    const G = new (Object.getPrototypeOf(Object.getPrototypeOf(seed)).constructor)(); G.name = "film-tunnel"; S.add(G); let n = 9990;
    const put = (o) => { o.material.depthTest = false; o.material.depthWrite = false; o.renderOrder = n++; o.userData.noPop = true; return o; };
    const zt = (r, z0, z1) => { const P = tube(r, z0, z1); for (let i = 0; i < P.length; i += 3) { const y = P[i + 1]; P[i + 1] = P[i + 2]; P[i + 2] = y; } return P; };
    put(tris(G, zt(1.6, -45, 0), flat("#07070b")));
    const ribs = []; for (let z = -44; z < 0; z += 2) ribs.push(...zt(1.58, z, z + 0.3)); put(tris(G, ribs, flat("#1b1a22")));
    put(box(G, [0, -1.1, -22.5], [3.2, 0.02, 45], flat("#0e0d10")));
    const sl = []; for (let z = -44.8; z < 0; z += 0.7) sl.push(z); const m = flat("#2b2016"); for (const z of sl) put(box(G, [0, -1.08, z], [1.9, 0.04, 0.24], m)).renderOrder = 9995;
    const rm = flat("#6b6c74"); for (const x of [-0.55, 0.55]) put(box(G, [x, -1.03, -22.5], [0.07, 0.08, 45], rm)).renderOrder = 9996; st = { G }; }
  const d = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]], l = Math.hypot(...d) || 1, D = 12 * (1 - f / 16), G = st.G;
  G.visible = f < 16; G.position.set(c.pos[0], c.pos[1], c.pos[2]); G.lookAt(c.target[0], c.target[1], c.target[2]); G.position.set(c.pos[0] + (d[0] / l) * D, c.pos[1] + (d[1] / l) * D, c.pos[2] + (d[2] / l) * D);
}; })()`;
// ---- Entry and exit joins (train-wall wipe in, under the pond out). Film-only; each has a page-side setup (run once,
// inside an async function) and a per-frame function. THREE comes from the page's own module (window.__T).
const three = `const T = window.__T || (window.__T = await import("/node_modules/three/build/three.module.js"));`;
// ENTRY: the site's own train coach (a clone of the baked "rail-coach" mesh, lit by the scene) rides across the lens
// left to right 1.5 m away, filling the frame's width on frame 0 with the campus seen through its open sides; its
// trailing end crosses the frame at 120 px per 60 fps frame (240 px per delivered frame at 960 wide) and is gone by
// delivered frame 5. The clone is held to the camera (which is moving at 14 m/s) and squashed to 15% in depth so its
// end face clears with the side. The site's coach is open-sided: it has no solid end wall, door or glazing, and
// cannot cover the whole frame (0.24 m from the lens it does, as a featureless dark slab; tried and dropped).
export const CAR = { d: 1.5, y: 1.8, half: 1.175, squash: 0.15, tail: -2.2, px: 120, lead: -90, until: 40 };
export const carSetup = `${three} let src = null; __qa.scene.traverse((o) => { if (!src && o.name === "rail-coach-baked") src = o; });
  src.geometry.computeBoundingBox(); window.__carLog = [src.geometry.boundingBox.min.toArray(), src.geometry.boundingBox.max.toArray()];
  const car = src.clone(); car.name = "film-car"; car.matrixAutoUpdate = false; car.frustumCulled = false; car.visible = false; __qa.scene.add(car); window.__car = car;`;
export const carFx = `(whole, x) => { const f = x ?? whole; const car = window.__car, C = ${JSON.stringify(CAR)}; if (!car) return; if (f >= C.until || ${process.env.FILM_CAR === "0"}) { car.visible = false; return; }
  const T = __T, c = __film.cam, p = new T.Vector3(...c.pos), fw = new T.Vector3(...c.target).sub(p).normalize(), rt = new T.Vector3().crossVectors(fw, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(rt, fw);
  const w = C.d * Math.tan(35 * Math.PI / 180) * 16 / 9, lat = ((C.px * f + C.lead - 480) / 480) * w;
  const o = p.clone().addScaledVector(fw, C.d + C.half * C.squash).addScaledVector(up, -C.y).addScaledVector(rt, lat - C.tail);
  car.matrix.makeBasis(fw.clone().multiplyScalar(C.squash), up, rt).setPosition(o); car.matrixWorldNeedsUpdate = true; car.visible = true; }`;
// EXIT, underwater pass (shot s11u): every site object is hidden; what is drawn is what is under the surface:
// a bowl (the pond's bed, 2.4 m deep), stones on it, the surface seen from below, a few thin streaks of bubbles rising,
// all in dense fog of the water colour (the fog is in these
// materials' own shader: the site resets scene.fog to its night blue every frame). UW.col is tuned so the delivered frame comes out near RGB (11, 56, 64).
export const UW = { col: process.env.UW_COL || "#344e4d", density: 0.55, surface: 0.255 };
export const underSetup = `${three} { const S = __qa.scene; S.updateMatrixWorld(true); const hide = [];
  S.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
    if (Math.abs(c.x + 26) < 0.5 && Math.abs(c.z - 42) < 0.5 && s.x > 11.5 && s.x < 13.2 && s.y < 0.3) hide.push(o); });
  const U = new T.Group(); U.name = "film-under"; U.visible = false; S.add(U); const col = new T.Color("${UW.col}");
  const mk = (g, hex, side) => { const m = new T.Mesh(g, new T.ShaderMaterial({ side: side ?? T.FrontSide, uniforms: { c: { value: new T.Color(hex) }, fc: { value: col }, k: { value: ${UW.density} } },
    vertexShader: "varying float vd; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vd = length(mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 c; uniform vec3 fc; uniform float k; varying float vd; void main(){ float t = 1.0 - exp(-k * k * vd * vd); gl_FragColor = vec4(mix(c, fc, t), 1.0);\\n#include <tonemapping_fragment>\\n#include <colorspace_fragment>\\n}" })); m.frustumCulled = false; U.add(m); return m; };
  const bowl = mk(new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), "#12443f", T.BackSide); bowl.scale.set(6.4, 2.4, 4.4); bowl.position.set(-26, ${UW.surface}, 42);
  const top = mk(new T.PlaneGeometry(13, 9), "#1c5560", T.DoubleSide); top.rotation.x = Math.PI / 2; top.position.set(-26, ${UW.surface}, 42);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 22; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * 0.8, x = Math.cos(a) * q, z = Math.sin(a) * q, s = 0.18 + rnd() * 0.35; const st = mk(new T.DodecahedronGeometry(s, 0), i % 3 ? "#16302c" : "#2a3a34"); st.position.set(-26 + x * 6.4, ${UW.surface} - 2.4 * Math.sqrt(Math.max(0, 1 - q * q)) + s * 0.4, 42 + z * 4.4); st.rotation.set(rnd() * 3, rnd() * 3, 0); }
  const streaks = []; for (let i = 0; i < 6; i++) { const b = mk(new T.BoxGeometry(0.008, 0.12 + rnd() * 0.15, 0.008), "#cfeee8"); const along = (i / 6) * 2.2, side = (i % 2 ? 1 : -1) * (0.7 + rnd() * 0.8); b.userData = { x: -26.2 - 0.5 * along + 0.866 * side, z: 42.3 + 0.866 * along + 0.5 * side, y: -1.4 * rnd(), v: 1.2 + rnd() }; streaks.push(b); }
  window.__under = { U, hide, col, streaks }; }`;
export const underFx = `(whole, f = whole) => { const u = window.__under, S = __qa.scene; S.background = u.col; u.U.visible = true; for (const o of S.children) if (o !== u.U) o.visible = false;
  for (const b of u.streaks) { const d = b.userData; b.position.set(d.x, ${UW.surface} - 0.05 - ((((0.3 - d.y) - d.v * f / 60) % 1.6) + 1.6) % 1.6, d.z); } }`;

// The eight globe lamps round the Oval (src/game/world/CampusOvalArt.ts) switch on one per sixteenth, each in one
// frame, as the eight letters of the paper title stand up: lamp k lights on the sixteenth letter k starts to rise,
// in the same left-to-right order as seen from the flight line. Film-only: a lit globe and an additive glow are put
// on each real post (its top is measured from the baked mesh); the posts themselves are the site's.
// lampSetup(moved): page code, needs T (three) in scope. moved = the two posts alleyFix shifts (s12 only).
import { tables as TB } from "./_stanford_steady.mjs";
const OV = [30, 75, 105, 150, 210, 255, 285, 330].map((d) => [20 - 0.66 * 13.4 * Math.cos((d * Math.PI) / 180), 32.35 - 0.65 * 10.1 * Math.sin((d * Math.PI) / 180)]);
const cE = TB.s12[223], rE = [-(cE.target[2] - cE.pos[2]), cE.target[0] - cE.pos[0]];
export const LAMPS = OV.slice().sort((a, b) => a[0] * rE[0] + a[1] * rE[1] - (b[0] * rE[0] + b[1] * rE[1]));
export const LAMP_ON = (k) => 112 + (k * 27.905) / 4; // 60 fps frame on s12's clock
export const lampSetup = (moved) => `{ const S = __qa.scene; S.updateMatrixWorld(true); const P = ${JSON.stringify(LAMPS)}, V = __qa.camera.position.constructor, v = new V(), top = P.map(() => 0);
  S.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || !o.geometry?.attributes.position) return; const p = o.geometry.attributes.position; if (p.count < 20000) return;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 1 || v.y > 4) continue; for (let k = 0; k < P.length; k++) if (Math.abs(v.x - P[k][0]) < 0.25 && Math.abs(v.z - P[k][1]) < 0.25) top[k] = Math.max(top[k], v.y); } });
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,236,180,1)"); gr.addColorStop(0.25, "rgba(255,214,130,0.5)"); gr.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const MV = ${JSON.stringify(moved ? { "12.34,35.63": [-1.15, -1.1], "27.66,29.07": [0.25, 1.6] } : {})};
  window.__lamps = P.map((p, k) => { const d = MV[p[0].toFixed(2) + "," + p[1].toFixed(2)] || [0, 0], grp = new T.Group(), y = (top[k] || 2.0) * (2.82 / 3.045);
    const m = new T.Mesh(new T.SphereGeometry(0.115, 20, 14), new T.MeshBasicMaterial({ color: 0xfff3cf, toneMapped: false, fog: false })); m.scale.y = 1.3;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, transparent: true, opacity: 0.7 })); sp.scale.set(1.7, 1.7, 1);
    grp.add(m, sp); grp.position.set(p[0] + d[0], y, p[1] + d[1]); grp.visible = false; m.frustumCulled = sp.frustumCulled = false; S.add(grp); return grp; });
  window.__lampLog = { top, P }; }`;
// (f) page code: f = whole 60 fps frame on s12's clock (s13 adds its offset).
export const lampFx = (off = 0) => `(f) => { (window.__lamps || []).forEach((g, k) => { g.visible = f + ${off} >= ${LAMP_ON(0)} + k * ${27.905 / 4} - 1e-6; }); }`;
