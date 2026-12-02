// Ring chain proof (film/TREATMENT.md "Ring chain"), Home rings. Shared page helper: finds round parts on the live journey
// train and returns them in world space each frame, so a camera can be held rigid to the train on a straight line through
// the ring's centre. disc(): the gold disc on the locomotive's boiler front. hub(): the gold hub of an engine wheel.
// Film-only grade: both are given a flat, unlit #E0B030 so the join frames are that exact colour.
export const GOLD = "#E0B030", CLOTH = "#B8402E", STEAM = "#F4F1EA";
// FILM-ONLY PROP: a flat red cloth banner (2.6 x 1.6) hung square across the camera's line at point c, facing along d (both [x,y,z]),
// under a beam on two ropes. It covers the descent-to-street join: the lens ends on it in h2 and starts behind it in rs.
export const BANNER = (c, d) => `{ const T = await import("/node_modules/three/build/three.module.js"); const S = window.__qa.scene, g = new T.Group(); g.name = "film-banner";
  const add = (geo, col, x, y, z) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, toneMapped: false, side: T.DoubleSide, fog: false })); m.position.set(x, y, z); g.add(m); };
  add(new T.PlaneGeometry(2.6, 1.6), "${CLOTH}", 0, 0, 0); add(new T.BoxGeometry(5.2, 0.1, 0.1), "#3a2a1e", 0, 1.25, 0);
  add(new T.BoxGeometry(0.03, 0.45, 0.03), "#3a2a1e", -1.2, 1.02, 0); add(new T.BoxGeometry(0.03, 0.45, 0.03), "#3a2a1e", 1.2, 1.02, 0);
  g.position.set(${c.join(", ")}); g.lookAt(${c.map((v, i) => v - d[i]).join(", ")}); S.add(g); }`;
// FILM-ONLY EFFECT: chimney steam, flat unlit puffs. steamOut(f0, f1): puffs leave the locomotive chimney from frame f0 and blow back
// to the lens, the first reaching it at frame f1; from fc on a cover puff drawn over everything encloses the lens (flat steam colour, full frame). steamIn(): one puff left behind in the air encloses the lens on
// the first frames and the train carries the camera out of it.
const PUFF = `const T = window.__T; const S = window.__qa.scene;
  if (!window.__puffs) { window.__puffs = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ color: "${STEAM}", toneMapped: false, side: T.DoubleSide, fog: false })); m.name = "film-steam"; m.frustumCulled = false; S.add(m); return m; }); }
  if (!window.__cover) { const m = new T.Mesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshBasicMaterial({ color: "${STEAM}", toneMapped: false, side: T.DoubleSide, fog: false, transparent: true, depthTest: false, depthWrite: false })); m.name = "film-steam-cover"; m.frustumCulled = false; m.renderOrder = 1e6; S.add(m); window.__cover = m; }
  const P = window.__puffs, C = window.__cover; P.forEach((m) => (m.visible = false)); C.visible = false;`;
export const STEAM_SETUP = `window.__T = await import("/node_modules/three/build/three.module.js")`;
export const steamOut = (f0, f1, fc = f1) => `{ ${PUFF} const F = t * 60; if (F >= ${f0}) { const c = window.__home.cars(), e = c[0], n = c[1], l = Math.hypot(e[0] - n[0], e[2] - n[2]), fx = (e[0] - n[0]) / l, fz = (e[2] - n[2]) / l;
    const ch = [e[0] + fx * 1.1, 4.3, e[2] + fz * 1.1], cam = window.__film.cam.pos;
    P.forEach((m, k) => { const s = (F - ${f0} - k * 5) / ${f1 - f0}; if (s <= 0) return; const u = Math.min(1, s), w = Math.sin(Math.PI * u), j = ((k * 7) % 5 - 2) * 0.35 * w;
      m.visible = true; m.position.set(ch[0] + (cam[0] - ch[0]) * u - fz * j, ch[1] + (cam[1] - ch[1]) * u + 1.4 * w, ch[2] + (cam[2] - ch[2]) * u + fx * j); m.scale.setScalar(0.35 + 2.4 * u); });
    if (F >= ${fc}) { P.forEach((m) => (m.visible = false)); C.visible = true; C.position.set(cam[0], cam[1], cam[2]); } } }`;
export const steamIn = () => `{ ${PUFF} const cam = window.__film.cam.pos; if (!window.__puff0 || t === 0) { const c = window.__home.cars(), e = c[0], n = c[1], l = Math.hypot(e[0] - n[0], e[2] - n[2]); window.__puff0 = [cam[0] - (e[0] - n[0]) / l * 0.3, cam[1], cam[2] - (e[2] - n[2]) / l * 0.3]; }
    P[0].visible = true; P[0].position.set(...window.__puff0); P[0].scale.setScalar(1.0); }`;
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
