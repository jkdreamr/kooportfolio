// Journey train geometry (per-car world boxes at progress 0.30, straight track) and sleeper spacing of every instanced mesh near the track.
import { LIB } from "../shots/_home.mjs";
const info = `(async () => { const T = await import("/node_modules/three/build/three.module.js"); __home.seek(0.30); const out = { cars: __home.cars(), boxes: [], inst: [] };
  const root = __qa.scene.getObjectByName("in-world-journey"); const b = new T.Box3();
  root.traverse((o) => { if (o.name === "journey-train-cars" || (o.type === "Group" && o.children.length >= 3 && o.children.every((c) => c.type === "Group") && !out.boxes.length)) { o.children.forEach((c) => { b.setFromObject(c); out.boxes.push([b.min.toArray().map((v) => +v.toFixed(2)), b.max.toArray().map((v) => +v.toFixed(2))]); }); } });
  const m = new T.Matrix4(), v = new T.Vector3();
  __qa.scene.traverse((o) => { if (o.isInstancedMesh && o.count > 40) { const ps = []; for (let i = 0; i < Math.min(o.count, 400); i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); ps.push([v.x, v.y, v.z]); }
    const d = []; for (let i = 1; i < ps.length; i++) d.push(Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][2] - ps[i - 1][2])); d.sort((a, b) => a - b);
    out.inst.push({ n: o.count, par: o.parent && o.parent.name, p0: ps[0].map((x) => +x.toFixed(1)), med: +d[d.length >> 1].toFixed(3), y: +ps[0][1].toFixed(2) }); } });
  return "TRAIN" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(7.4); 1" }, { wait: 1500, run: 5 }, { eval: "__home.ride(0.3).then(() => 1)" }, { eval: info }];
