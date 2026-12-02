// Ring chain proof (film/TREATMENT.md "Ring chain"), Home rings. Shared page helper: finds round parts on the live journey
// train and returns them in world space each frame, so a camera can be held rigid to the train on a straight line through
// the ring's centre. disc(): the gold disc on the locomotive's boiler front. hub(): the gold hub of an engine wheel.
// Film-only grade: both are given a flat, unlit #E0B030 so the join frames are that exact colour.
export const GOLD = "#E0B030";
export const RING = `{ const qa = window.__qa, V = qa.camera.position.constructor; const T = await import("/node_modules/three/build/three.module.js");
  const flat = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
  const cars = () => { const root = qa.scene.getObjectByName("in-world-journey"); let best = null;
    root.traverse((o) => { if (o.name === "journey-train-cars" || (!best && o.type === "Group" && o.children.length >= 3 && o.children.every((c) => c.type === "Group"))) best = o; }); return best.children; };
  const fwd = () => { const c = cars(), e = new V(), n = new V(); c[0].getWorldPosition(e); c[1].getWorldPosition(n); const f = e.clone().sub(n); f.y = 0; return { e, f: f.normalize() }; };
  window.__ring = {
    disc() { const { e, f } = fwd(); let best = null; cars()[0].updateWorldMatrix(true, true);
      cars()[0].traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.geometry.type !== "CylinderGeometry") return; o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), c = b.getCenter(new V()), k = c.clone().sub(e).dot(f); if (!best || k > best.k) best = { k, c, o, r: (b.max.y - b.min.y) / 2 }; });
      if (!best.o.userData.film) { best.o.userData.film = 1; best.o.material = flat("${GOLD}"); }
      return { c: best.c, r: best.r, n: f }; },
    hub(i) { const { e } = fwd(); let m = null; cars()[0].updateWorldMatrix(true, true);
      cars()[0].traverse((o) => { if (o.isInstancedMesh && o.geometry.type === "CylinderGeometry") { const s = o.instanceMatrix.array; const sc = Math.hypot(s[0], s[1], s[2]); if (!m || sc < m.sc) m = { o, sc }; } });
      if (!m.o.userData.film) { m.o.userData.film = 1; m.o.material = flat("${GOLD}"); const C = m.o.instanceColor && m.o.instanceColor.array; if (C) { C.fill(1); m.o.instanceColor.needsUpdate = true; } }
      const M = m.o.matrixWorld.clone(); const I = M.clone(); m.o.getMatrixAt(i, I); M.multiply(I); const a = M.elements;
      const c = new V(a[12], a[13], a[14]), n = new V(a[4], a[5], a[6]).normalize(); if (n.dot(c.clone().sub(e)) < 0) n.negate(); n.y = 0; n.normalize(); return { c, n, r: m.sc }; },
    look(g, d, fov, yaw = 0) { const p = [g.c.x + g.n.x * d, g.c.y, g.c.z + g.n.z * d], c = Math.cos(yaw), s = Math.sin(yaw), x = -g.n.x, z = -g.n.z;
      window.__film.cam = { pos: p, target: [p[0] + (x * c + z * s) * 10, p[1], p[2] + (z * c - x * s) * 10], fov, roll: 0 }; } }; }`;
