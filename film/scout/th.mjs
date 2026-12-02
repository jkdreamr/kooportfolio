// Theater interior: enter the real scene, list its extents, look down the aisle.
import { LIB } from "../shots/_home.mjs";
const info = `(async () => { const T = await import("/node_modules/three/build/three.module.js"); const b = new T.Box3(); const out = [];
  __qa.scene.children.forEach((o) => { b.setFromObject(o); out.push([o.name || o.type, b.min.toArray().map((v) => +v.toFixed(1)), b.max.toArray().map((v) => +v.toFixed(1))]); });
  return "INFO" + JSON.stringify({ scene: __qa.game.getState().scene, p: [__qa.runtime.x, __qa.runtime.z], out }).slice(0, 3000); })()`;
const steps = [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1000, run: 5 },
  { eval: "__film.go('theater'); 1" }, { wait: 8000, run: 30 }, { wait: 4000, run: 30 }, { eval: info },
];
const c = { a: [[0, 1.6, 9], [0, 2.5, -10]], b: [[0, 1.6, 3], [0, 2.5, -10]], c: [[0, 6, 9], [0, 1, -8]], d: [[3, 1.6, -4], [-3, 1.5, 8]], e: [[0, 14, 0.1], [0, 0, 0]] };
for (const k in c) steps.push({ cam: { pos: c[k][0], target: c[k][1], fov: 60 }, run: 3, shot: "th_" + k });
export default steps;
