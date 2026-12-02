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
// s10 island half: the tower door really opens. The site's door is a fixed slab on a solid block; here the slab, its
// bars, handle and lock are re-parented to a hinge and swung outward, and the opening behind them is dark with a
// small gold light in it (the vault's doorway, seen from far down the passage).
export const GLOW = "#d9b676";
const DOOR = 44; // = DOOR_FRAMES in _stanford_steady.mjs: first 60 fps frame of the vault half
// Incoming half of the s9 -> s10 wipe: s9 ends with the football (site colour #713b25) covering the lens. s10 opens on a
// flat panel of that leather, 20% darker, 0.2 m ahead of the lens for 60 fps frames 0-3, which then lifts over the lens
// and is gone by frame 8 (the scene grade pulls the panel toward red, hence the yellower hex), while the camera is already at cruise speed toward the tower door.
export const COVER = "#5a3a14";
export const doorFix = `(() => { let st = null; return (f) => {
  if (!st) { ${kit}
    const leaf = [], V = __qa.camera.position.constructor, c = new V();
    S.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); bb.getCenter(c);
      if (Math.abs(c.x - 4.82) < 0.56 && c.z > 54.4 && c.z < 54.6 && c.y > 0.4 && c.y < 2.6 && bb.max.x - bb.min.x < 1.15) leaf.push(o); });
    const hinge = new seed.parent.constructor(); hinge.position.set(4.292, 0, 54.577); S.add(hinge); hinge.updateMatrixWorld(true);
    for (const o of leaf) hinge.attach(o);
    box(S, [4.82, 1.345, 54.592], [1.07, 2.22, 0.004], mat("#000000"));
    box(S, [4.82, 1.234, 54.588], [0.039, 0.039, 0.002], mat("${GLOW}", true));
    st = { hinge, n: leaf.length, cover: box(S, [0, 0, 0], [0.8, 0.4, 0.01], mat("${COVER}", true)) }; window.__filmDoor = st.n;
  }
  const cp = __film.cam && __film.cam.pos, k = Math.max(0, f - 1) / 6; st.cover.visible = false; // ring chain: the football wipe into s10 is dropped
  if (cp) st.cover.position.set(cp[0], cp[1] + 0.36 * k, cp[2] + 0.2);
  const u = Math.max(0, Math.min(1, (f - 2) / 30)); st.hinge.rotation.y = u * u * (3 - 2 * u) * 1.75; st.hinge.updateMatrixWorld(true);
}; })()`;
// s10 vault half: the secret room is built with two walls and no ceiling (the site's camera never looks the other way).
// Adds the right and front walls, a beamed ceiling and the dark passage the camera arrives through, and hides the
// "EXIT" plate over the doorway (it would read backwards as an entrance).
// Join: the island half ends 0.14 m from the gold square in the dark doorway. The vault half opens behind a black
// mask 0.2 m in front of the lens with a square hole the size that square had reached, and the hole grows by 1.45x
// per 60 fps frame until it clears the frame (7 frames), so the square widens into the vault instead of jumping.
// Also removes the crate 2.3 m left of the line just inside the doorway (it left frame as a dark wedge in the
// bottom-left corner for two preview frames).
export const vaultFix = `(() => { let iris = null; return (f) => { if (iris) return iris(f); ${kit}
  const R = new seed.parent.constructor(); R.name = "film-vault-shell"; S.add(R);
  const wall = mat("#d8c4a1"), back = mat("#e6d4b3"), trim = mat("#967347"), beam = mat("#785a39"), ceil = mat("#b89a6c"), dark = mat("#000000");
  box(R, [10.8, 2.9, 0], [0.4, 5.8, 27], wall); box(R, [10.5, 0.35, 0], [0.4, 0.45, 26], trim);          // right wall + skirting
  box(R, [-10.8, 5.3, 0], [0.4, 1.0, 27], wall);                                                            // left wall up to the ceiling
  for (const s of [-1, 1]) { box(R, [s * 6.4, 2.9, 12.75], [9.2, 5.8, 0.4], back); box(R, [s * 6.4, 0.35, 12.5], [9.2, 0.45, 0.2], trim); } // front wall
  box(R, [0, 4.6, 12.75], [3.8, 2.42, 0.4], back);                                                           // front wall above the doorway
  box(R, [0, 5.95, 0], [22, 0.3, 27], ceil);                                                                 // ceiling
  for (let z = -10; z <= 10; z += 4) box(R, [0, 5.68, z], [21.6, 0.28, 0.4], beam);                          // ceiling beams
  box(R, [0, -0.06, 17.5], [3.6, 0.1, 9.6], dark); box(R, [0, 3.44, 17.5], [3.6, 0.1, 9.6], dark);           // passage floor, roof
  for (const s of [-1, 1]) box(R, [s * 1.78, 1.7, 17.5], [0.1, 3.5, 9.6], dark);                              // passage walls
  box(R, [0, 1.7, 22.3], [3.7, 3.6, 0.1], dark);                                                             // passage end
  const V = __qa.camera.position.constructor, c = new V();
  S.traverse((o) => { if (!o.isMesh || !o.geometry || o.name === "film-fix") return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.clone().applyMatrix4(o.matrixWorld).getCenter(c); if (Math.abs(c.x) < 0.2 && Math.abs(c.y - 3.55) < 0.1 && Math.abs(c.z - 12.43) < 0.15) o.visible = false; });
  const inBox = (p) => p.x > -3.4 && p.x < -1.55 && p.z > 8.3 && p.z < 10.5 && p.y > -0.2 && p.y < 1.9, rm = { inst: 0, mesh: 0, verts: 0 }, v = new V(), M = S.matrixWorld.constructor, m = new M(), w = new M();
  S.traverse((o) => { if (!o.isMesh || !o.geometry || o.isSkinnedMesh || o.name === "film-fix" || /character/.test(o.parent?.name || "")) return; const g = o.geometry, p = g.attributes.position; if (!p) return; if (!g.boundingBox) g.computeBoundingBox();
    if (o.isInstancedMesh) { let hit = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); g.boundingBox.clone().applyMatrix4(w).getCenter(c);
        if (inBox(c) && c.y > 0.12) { m.makeScale(0, 0, 0); o.setMatrixAt(i, m); hit++; } } if (hit) { o.instanceMatrix.needsUpdate = true; rm.inst += hit; } return; }
    const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); bb.getCenter(c); if (inBox(c) && c.y > 0.12 && bb.max.x - bb.min.x < 2) { o.visible = false; rm.mesh++; return; }
    if (bb.max.x < -3.4 || bb.min.x > -1.55 || bb.max.z < 8.3 || bb.min.z > 10.5) return;
    let n = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (inBox(v) && v.y > 0.12) { v.y = -40; o.worldToLocal(v); p.setXYZ(i, v.x, v.y, v.z); n++; } } if (n) { p.needsUpdate = true; rm.verts += n; } });
  console.log("[film] vault crate removed", JSON.stringify(rm));
  const I = new seed.parent.constructor(); S.add(I); const blk = mat("#000000"), P = [0, 1, 2, 3].map(() => box(I, [0, 0, 0], [1, 1, 0.004], blk));
  iris = (f) => { const cam = __film.cam, k = f - ${DOOR}, a = 0.028 * Math.pow(1.45, k), oy = 0.048 / Math.pow(1.45, k); I.visible = !!cam && k < 7; if (!I.visible) return;
    I.position.set(...cam.pos); I.lookAt(...cam.target);
    P[0].position.set(0, oy + a + 1, 0.2); P[0].scale.set(4, 2, 1); P[1].position.set(0, oy - a - 1, 0.2); P[1].scale.set(4, 2, 1);
    P[2].position.set(a + 1, oy, 0.2); P[2].scale.set(2, 2 * a + 0.002, 1); P[3].position.set(-a - 1, oy, 0.2); P[3].scale.set(2, 2 * a + 0.002, 1); I.updateMatrixWorld(true); };
  iris(f);
}; })()`;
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

// Ring chain IN (film/RINGS.md): the sequence opens on flat gold, which is a gold ring around the lens that the camera
// leaves: 60 fps frames 0-3 are a full gold cover, then the ring's hole opens from the frame centre until it clears.
export const GOLD = "#E0B030", WATER = "#2A6F8F";
export const ringOpen = (color) => `(() => { let st = null; return (f) => { const c = __film.cam; if (!c) return; if (!st) { ${kit}
    const m = flat("${color}"); m.depthTest = true; m.depthFunc = 1; m.depthWrite = true;
    const ring = tris(S, annulus(1, 600, 0), m), cover = tris(S, annulus(0, 600, 0), m); ring.renderOrder = cover.renderOrder = 9999; st = { ring, cover }; }
  const d = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]], l = Math.hypot(...d) || 1, q = c.pos.map((v, i) => v + (d[i] / l) * 0.3);
  for (const o of [st.ring, st.cover]) { o.position.set(q[0], q[1], q[2]); o.lookAt(c.pos[0], c.pos[1], c.pos[2]); o.rotateX(Math.PI / 2); }
  st.cover.visible = f < 4; st.ring.visible = f >= 4 && f < 20; const u = (f - 3) / 14; st.ring.scale.setScalar(0.004 + 0.5 * Math.pow(Math.max(0, u), 1.7));
}; })()`;
export const ringIn = ringOpen(GOLD);
// Inner joins: a round flat disc standing in the world square on the line, 0.25 m beyond the camera's position at
// 60 fps frame idx of the table, so the camera flies at its centre and it fills the lens for the last frames before
// the join (the next part opens behind ringOpen of the same colour). Radius r metres; grow = [frames, r0] lets it
// swell from r0 over the last frames (the vault's gold); rim adds a stone ring round it (the Oval's dark round arch).
// Once it is near enough to fill the frame it draws over everything, so nothing in front of it breaks the fill.
export const DARK = "#000000";
export const portal = (color, table, idx, r, { rim = false, grow = null, f0 = 0 } = {}) => { const c = table[idx], d = c.target.map((v, i) => v - c.pos[i]), l = Math.hypot(...d), D = d.map((v) => v / l), P = c.pos.map((v, i) => v + D[i] * 0.25);
  return `(() => { let st = null; return (f) => { const c = __film.cam; if (!c) return; if (!st) { ${kit}
    const m = flat("${color}"), disc = tris(S, annulus(0, 1, 0), m); disc.position.set(${P}); disc.lookAt(${P.map((v, i) => v - D[i])}); disc.rotateX(Math.PI / 2);
    const ring = ${rim} ? tris(S, annulus(1, 1.13, 0), mat("#b9a98a")) : null; if (ring) { ring.position.copy(disc.position); ring.quaternion.copy(disc.quaternion); }
    st = { m, disc, ring }; }
  const g = ${JSON.stringify(grow)}, k = f - ${f0}, u = g ? Math.max(0, Math.min(1, (k - (${idx} - g[0])) / g[0])) : 1, R = g ? g[1] + (${r} - g[1]) * u * u : ${r};
  st.disc.scale.setScalar(R); if (st.ring) st.ring.scale.setScalar(R);
  const dist = ${D.map((v, i) => `(${P[i]} - c.pos[${i}]) * ${v}`).join(" + ")}, fill = dist < R / 1.5;
  st.m.depthFunc = fill ? 1 : 3; st.disc.renderOrder = fill ? 9999 : 0; st.disc.visible = dist > 0.02 || fill;
}; })()`; };
// Ring chain OUT: a film-only round fountain basin on the s11 line. The camera dives into its water; once the lens is
// under the surface a flat water-colour cover fills the frame (the next sequence opens on the same colour).
export const BASIN = [19.8, 21.7], BASIN_Y = 0.42;
// The engine's grade moves an unlit colour (#2A6F8F comes out about #00739C at night), so the water and the cover are
// given WATER_IN = #406C84, the input measured to come out as (43, 110-111, 143-144) at the night hour (FILM_CAL, see below).
export const WATER_IN = process.env.FILM_WATER_IN || "#406C84";
// FILM_CAL='["#rrggbb", ...]': calibration. From 60 fps frame 112 on (after the delivered frames) the cover shows the
// listed colours, two frames each, so one render of s11 --from 56 measures what each input comes out as.
const CAL = process.env.FILM_CAL || "null";
// The two villagers standing within 3.3 m of the basin (instanced body parts under village-npcs) are scaled to nothing
// before every draw; the site rewrites their matrices each frame, so the renderer's render call is wrapped.
export const basinFix = `(() => { let st = null; return (f) => { const c = __film.cam; if (!c) return; if (!st) { ${kit}
    const G = new seed.parent.constructor(); G.name = "film-basin"; G.position.set(${BASIN[0]}, 0, ${BASIN[1]}); S.add(G);
    const stone = mat("#b9a98a"), lip = mat("#d8cbb0"), water = flat("${WATER_IN}"), R = 1.5, W = 0.28, H = ${BASIN_Y} + 0.1;
    tris(G, [...tube(R + W, -0.3, H), ...tube(R, -0.3, H)], stone); tris(G, annulus(R, R + W, H), lip); tris(G, annulus(0, R, ${BASIN_Y}), water);
    const m = flat("${WATER_IN}"); m.depthTest = true; m.depthFunc = 1; m.depthWrite = true; const cover = tris(S, annulus(0, 600, 0), m); cover.renderOrder = 9999; st = { cover, m };
    const npcs = S.getObjectByName("village-npcs"), V = __qa.camera.position.constructor, p = new V(), M = S.matrixWorld.constructor, im = new M(), w = new M(), gl = __qa.gl, r = gl.render;
    const clear = () => { if (npcs) npcs.traverse((o) => { if (!o.isInstancedMesh) return; let n = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); w.multiplyMatrices(o.matrixWorld, im); p.setFromMatrixPosition(w);
      if (Math.hypot(p.x - ${BASIN[0]}, p.z - ${BASIN[1]}) < 3.3) { im.makeScale(0, 0, 0); o.setMatrixAt(i, im); n++; } } if (n) o.instanceMatrix.needsUpdate = true; }); };
    gl.render = (sc, cam) => { clear(); return r(sc, cam); }; }
  const d = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]], l = Math.hypot(...d) || 1, q = c.pos.map((v, i) => v + (d[i] / l) * 0.3);
  st.cover.position.set(q[0], q[1], q[2]); st.cover.lookAt(c.pos[0], c.pos[1], c.pos[2]); st.cover.rotateX(Math.PI / 2); st.cover.visible = c.pos[1] < ${BASIN_Y} + 0.05;
  const cal = ${CAL}; if (cal && f >= 112) { st.cover.visible = true; st.m.emissive.set(cal[Math.min(cal.length - 1, (f - 112) >> 1)]); }
}; })()`;
export const both = (...fs) => `((F) => (f) => { for (const g of F) g(f); })([${fs.join(", ")}])`;
