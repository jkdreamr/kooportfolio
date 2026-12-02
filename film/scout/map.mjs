// Top-down map of Home (13.5 px per unit at 1920x1080, centre [-6,-18], screen up = -z) and a ray-cast height grid.
import { LIB } from "../shots/_home.mjs";
const H = `(() => { const R = new (__qa.camera.position.constructor)(); const THREE = { V: R.constructor };
  const rc = window.__rc || (window.__rc = (() => { let Ray = null; __qa.scene.traverse((o) => {}); return null; })());
  return 1; })()`;
const cast = (x0, x1, z0, z1, st) => `(() => { const V = __qa.camera.position.constructor; const RC = window.__film.Raycaster || null;
  const t0 = performance.now(); const out = [];
  const ray = window.__ray || (window.__ray = (() => { const r = __qa.raycaster ? __qa.raycaster.clone() : null; return r; })());
  if (!ray) return "no raycaster: " + Object.keys(__qa).join(",");
  ray.far = 200; const meshes = []; __qa.scene.traverse((o) => { if (o.isMesh && o.visible && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count < 4e6) meshes.push(o); });
  for (let z = ${z0}; z <= ${z1}; z += ${st}) { const row = []; for (let x = ${x0}; x <= ${x1}; x += ${st}) { ray.set(new V(x, 60, z), new V(0, -1, 0)); const h = ray.intersectObjects(meshes, false).find((i) => i.point.y < 40); row.push(h ? +h.point.y.toFixed(1) : null); } out.push(row); }
  return JSON.stringify({ ms: performance.now() - t0, n: meshes.length, out }); })()`;
export default [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hour(7.5); 1" }, { wait: 1000, run: 5 },
  { eval: "Object.keys(__qa).join(',')" },
  { cam: { pos: [-6, 250, -17.9], target: [-6, 0, -18], fov: 18.18 }, run: 3, shot: "map" },
  { eval: cast(-30, -20, -6, -2, 2) },
];
