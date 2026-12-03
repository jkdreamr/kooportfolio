// Home opening (owner review of the v3 cut): ONE smooth camera table, no cuts, no lens change, no time remap. It starts
// high and far to the south-east with all three islands in frame, glides down a straight line onto Home's south-east rim,
// levels out past the falls and the water wheel and runs north up the east lane at roof height. One ease only: speed
// falls from V0 to V1 over the first TD seconds and is constant after. Table frames 0..PLATE-1 (60 fps count) are the h0
// plate for the paper session (223 frames at 30 fps); the same table runs on without a cut into Home's first shot.
// FILM-ONLY: the site mounts one island at a time. FAR (page code) visits Stanford and Korea, copies their meshes (world
// matrices baked) into two groups and puts them beside Home at OFFS, so one camera and one render shows all three.
// The layout of the three islands is invented for the film. A copied material whose shader hook reads a part of its
// own island that is no longer mounted falls back to the plain material (the hook is skipped).
import { steady, check } from "../harness/steady.mjs";
export const PLATE = 446, A = 340, N = PLATE + A, FOV = 50, V1 = 12.6, TD = 9.5;
export const WAY = [[188, 247, 244], [26, 9, 22], [20.3, 4.6, 8], [19.2, 3.7, 0.5], [18.6, 2.6, -10], [18.6, 2.3, -44]];
export const OFFS = { stanford: [-61, 0, 90], korea: [133, 0, -52] };
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// Path length used: up to z = -27 on the lane at table frame N; the last waypoint only keeps the line straight beyond it.
const L = WAY.slice(0, -1).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), LN = L - 17, T = N / 60;
export const V0 = V1 + (LN - V1 * T) / (TD / 2);
const sm = (x) => x * x * (3 - 2 * x), speed = (t) => V1 + (V0 - V1) * (t < TD ? 1 - sm(t / TD) : 0);
// PAD frames are built before and after and cut off, so the smoothing has real path on both sides of every frame kept.
const PAD = 45, dir0 = WAY[0].map((v, i) => (v - WAY[1][i]) / len(WAY[0], WAY[1])), W2 = [WAY[0].map((v, i) => v + dir0[i] * (V0 * PAD) / 60), ...WAY.slice(1)], L2 = L + (V0 * PAD) / 60;
const M = N + 12 + 2 * PAD, cum = [0]; for (let f = 1; f <= M; f++) cum.push(cum[f - 1] + speed(Math.max(0, f - 0.5 - PAD) / 60) / 60);
export const TAB = steady(W2, { frames: M, fov: FOV, ahead: 10, smooth: 0.5, handles: 0, ease: (u) => cum[Math.round(u * M)] / L2 }).slice(PAD, PAD + N + 13);
export const LINT = check(TAB, 60, { pitchRate: 60 }, "open");
export const FAR = `{ const T = await import("/node_modules/three/build/three.module.js"); const film = window.__film, qa = window.__qa, far = {};
  const R = await import("/src/game/core/islandRail.ts");
  // The island's lapping train is copied as live groups (userData.train) so a shot can keep it running on the frozen copy.
  const snap = (w) => { const root = qa.scene.getObjectByName("hub-root"); root.updateMatrixWorld(true); const g = new T.Group(); let n = 0, tr = null, rail = null; try { rail = R.railForWorld(w); } catch (e) {}
    if (rail) root.traverse((o) => { if (o.type === "Group" && o.children.length >= 2 && o.children.every((c) => c.type === "Group" && Math.abs(c.position.y - rail.height) < 1e-6 && Math.hypot(c.position.x, c.position.z) > 5)) tr = o; });
    const cars = tr ? tr.children.map((c) => { const k = new T.Group(); k.position.copy(c.position); k.rotation.copy(c.rotation); g.add(k); return k; }) : []; if (tr) g.userData.train = { cars, w };
    root.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return; { let q = o, nm = ""; while (q && q !== root) { nm += q.name + "<"; q = q.parent; } if (nm === "<" || /env-clouds|han-river-out|wildlife/.test(nm)) return; } let v = true, p = o; while (p) { if (!p.visible) v = false; p = p.parent; } if (!v) return;
      let m; if (o.isInstancedMesh) { m = new T.InstancedMesh(o.geometry.clone(), o.material, o.count); m.instanceMatrix = o.instanceMatrix.clone(); if (o.instanceColor) m.instanceColor = o.instanceColor.clone(); } else m = new T.Mesh(o.geometry.clone(), o.material);
      for (const mat of [].concat(m.material)) if (mat && mat.onBeforeCompile && !mat.__filmSafe) { const fn = mat.onBeforeCompile; mat.__filmSafe = true; mat.onBeforeCompile = function (...a) { try { return fn.apply(this, a); } catch (e) {} }; }
      { const nm = []; let q = o; while (q && q !== root) { if (q.name) nm.push(q.name); q = q.parent; } m.name = nm.join("<"); } m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.renderOrder = o.renderOrder; m.frustumCulled = false; { let car = null, q = o; while (q && tr) { if (q.parent === tr) { car = q; break; } q = q.parent; } if (car) { m.matrix.copy(car.matrixWorld).invert().multiply(o.matrixWorld); cars[tr.children.indexOf(car)].add(m); } else g.add(m); } n++; });
    g.userData.n = n; const b = new T.Box3().setFromObject(g); g.userData.box = [b.min.x, b.min.z, b.max.x, b.max.z]; return g; };
  const go = async (w) => { film.world(w); for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 250)); film.run(2); if (qa.game.getState().world === w && i > 24) break; } };
  for (const [w, o] of Object.entries(${JSON.stringify(OFFS)})) { await go(w); const g = snap(w); g.name = "film-far-" + w; g.position.set(o[0], o[1], o[2]); far[w] = g; }
  await go("home"); for (const g of Object.values(far)) qa.scene.add(g); window.__far = far; }`;
