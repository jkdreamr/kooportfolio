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
    const o = new Mesh(g, m); o.position.set(...c); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.name = "film-fix"; parent.add(o); return o; };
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
  const cp = __film.cam && __film.cam.pos, k = Math.max(0, f - 1) / 6; st.cover.visible = !!cp && f < 8;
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
