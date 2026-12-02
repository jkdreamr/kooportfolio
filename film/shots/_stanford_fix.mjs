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
//  - the palm at the alley mouth (10.8, 39.5) moves 1.7 m to the right of the line;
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
  moveProp(10.8, 39.5, [1.45, 0.9]); moveProp(12.34, 35.63, [-1.15, -1.1]); moveProp(27.66, 29.07, [0.25, 1.6]);
  for (const [o, p0] of touched) { const g = o.geometry, q = g.attributes.position; q.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); recs.push({ o, g, q, p0 }); }
}; return fx; })()`;

export const both = (...fs) => `((F) => (f) => { for (const g of F) g(f); })([${fs.join(", ")}])`;

// IN half of transition #4 (film/POPUP.md): Home's train enters the tunnel and the frame is dark; this sequence opens on
// the tunnel's far end, a small bright disc of sky at frame centre that grows until it clears the frame in 15 table
// frames (30 fps frames 0-7). It is a dark sheet 0.3 m ahead of the lens with a round hole; the picture in the hole is
// the fall beside Hoover Tower, already moving. There is no frame of full darkness in this sequence.
export const tunnelIn = `(() => { let st = null; return (f) => { const c = __film.cam; if (!c) return; if (!st) { ${kit}
    const m = flat("#000000"); const ring = tris(S, annulus(1, 600, 0), m); ring.renderOrder = 9999; ring.userData.noPop = true; st = { ring }; }
  const d = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]], l = Math.hypot(...d) || 1, q = c.pos.map((v, i) => v + (d[i] / l) * 0.3);
  const o = st.ring; o.position.set(q[0], q[1], q[2]); o.lookAt(c.pos[0], c.pos[1], c.pos[2]); o.rotateX(Math.PI / 2);
  o.visible = f < 16; o.scale.setScalar(0.03 + 0.55 * Math.pow(f / 15, 1.7));
}; })()`;
