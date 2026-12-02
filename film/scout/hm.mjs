// Ray-cast height grid of Home (top surface below y=40) and where the villagers and the cat are.
import { LIB } from "../shots/_home.mjs";
const cast = `(async () => { const T = await import("/node_modules/three/build/three.module.js");
  const ray = new T.Raycaster(); ray.far = 200; const meshes = [];
  __qa.scene.traverse((o) => { if (o.isMesh && o.visible && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry?.attributes?.position) { let v = true, p = o; while (p) { if (!p.visible) v = false; p = p.parent; } if (v) meshes.push(o); } });
  const t0 = performance.now(), out = [], D = new T.Vector3(0, -1, 0);
  for (let z = -58; z <= 22; z += 1) { const row = []; for (let x = -58; x <= 46; x += 1) { ray.set(new T.Vector3(x, 40, z), D); const hits = []; for (const m of meshes) T.Mesh.prototype.raycast.call(m, ray, hits); hits.sort((a, b) => a.distance - b.distance); const h = hits[0]; row.push(h ? +h.point.y.toFixed(1) : -99); } out.push(row); }
  return "HM" + JSON.stringify({ ms: performance.now() - t0, n: meshes.length, x0: -58, z0: -58, out }); })()`;
const who = `(() => { const V = __qa.camera.position.constructor, out = []; const g = __qa.scene.getObjectByName("village-npcs"); (g ? g.children : []).forEach((o) => { {  const v = new V(); (o.children[0] || o).getWorldPosition(v); out.push([o.name || o.type, +v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]); } }); __qa.scene.traverse((o) => { if (/cat|wheel|door|theater|cinema|lamp/i.test(o.name || "")) { const v = new V(); o.getWorldPosition(v); out.push([o.name, +v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]); } }); return "WHO" + JSON.stringify(out.slice(0, 150)) + JSON.stringify([__qa.runtime.x, __qa.runtime.z]); })()`;
export default [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hour(7.5); 1" }, { wait: 1000, run: 5 },
  { eval: who }, { eval: cast },
];
