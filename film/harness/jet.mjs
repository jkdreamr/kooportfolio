// FILM-ONLY flying copy of the site's passenger jet (src/game/world/TravelVehicles.tsx JetBody/PassengerJet: same parts,
// sizes and colours, gear up). Nose is +Z. Page code: run JET once, then __jet.set([x, y, z], [x2, y2, z2], bank) per frame
// (position, a point ahead on its path, roll in radians) or __jet.hide().
export const JET = `{ const T = await import("/node_modules/three/build/three.module.js"); const g = new T.Group(), mats = {}, mat = (c) => mats[c] || (mats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const box = new T.BoxGeometry(1, 1, 1), ball = new T.SphereGeometry(1, 24, 16), cyl = new T.CylinderGeometry(1, 1, 1, 20);
  const add = (geo, p, s, c, r) => { const m = new T.Mesh(geo, mat(c)); m.position.set(...p); m.scale.set(...s); if (r) m.rotation.set(...r); m.castShadow = true; m.userData.noPop = true; g.add(m); return m; };
  add(ball, [0, 0, 0], [0.65, 0.65, 4], "#ece5cf"); add(ball, [0, 0.28, 2.8], [0.52, 0.32, 0.8], "#527781"); add(box, [-0.625, 0, -1.7], [0.06, 0.8, 0.65], "#526673");
  add(box, [0, 0.2, -2.9], [3.5, 0.12, 1], "#356a67"); add(box, [0, 0.95, -2.8], [0.18, 1.8, 1.5], "#356a67", [-0.25, 0, 0]);
  for (const side of [-1, 1]) { for (const z of [-1.8, -1.1, -0.4, 0.3, 1, 1.7]) add(box, [side * 0.61, 0.15, z], [0.08, 0.2, 0.26], "#476673");
    add(cyl, [side * 2.25, -0.45, 0.05], [0.36, 1.6, 0.36], "#657d7b", [Math.PI / 2, 0, 0]); add(cyl, [side * 2.25, -0.45, 0.86], [0.32, 0.02, 0.32], "#476673", [Math.PI / 2, 0, 0]); add(cyl, [side * 2.25, -0.45, -0.53], [0.26, 0.85, 0.26], "#476673", [Math.PI / 2, 0, 0]); }
  add(box, [0, -0.02, -0.2], [8.5, 0.15, 1.6], "#d6d4c5", [0, -0.12, 0]);
  const rig = new T.Group(); rig.add(g); rig.name = "film-jet"; rig.visible = false; window.__qa.scene.add(rig);
  window.__jet = { rig, set(p, a, bank) { rig.visible = true; rig.position.set(...p); rig.lookAt(a[0], a[1], a[2]); g.rotation.z = bank; }, hide() { rig.visible = false; } }; }`;
