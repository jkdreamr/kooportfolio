// Ring scout B: round things on the journey train (chimney, boiler front, wheel hub), read from the live scene.
import { LIB } from "../shots/_home.mjs";
const view = (name, js) => [{ eval: `{ const c = __home.cars(), e = c[0], n = c[1], d = [e[0] - n[0], 0, e[2] - n[2]], l = Math.hypot(d[0], d[2]); const fx = d[0] / l, fz = d[2] / l; ${js}; 1 }` }, { run: 1, shot: name }];
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.near = 0.05; __home.hour(7.4); 1" }, { wait: 1500, run: 5 }, { eval: "__home.ride(0.2).then(() => 1)" },
  ...view("chimney", "__film.cam = { pos: [e[0] + fx * 1.2, e[1] + 6, e[2] + fz * 1.2], target: [e[0] + fx * 1.2, e[1], e[2] + fz * 1.21], fov: 40, roll: 0 }"),
  ...view("boiler", "__film.cam = { pos: [e[0] + fx * 7, e[1] + 1.6, e[2] + fz * 7], target: [e[0], e[1] + 1.6, e[2]], fov: 40, roll: 0 }"),
  ...view("wheel", "__film.cam = { pos: [e[0] - fz * 5, e[1] + 0.6, e[2] + fx * 5], target: [e[0], e[1] + 0.6, e[2]], fov: 40, roll: 0 }"),
  ...view("loco", "__film.cam = { pos: [e[0] - fz * 7 + fx * 6, e[1] + 3, e[2] + fx * 7 + fz * 6], target: [e[0], e[1] + 1.2, e[2]], fov: 45, roll: 0 }"),
  { eval: `{ const out = []; __qa.scene.getObjectByName("in-world-journey").traverse((o) => { if (o.isInstancedMesh && o.geometry.type === "CylinderGeometry") out.push([o.count, o.geometry.parameters.radialSegments]); }); JSON.stringify(out) + " cars " + JSON.stringify(__home.cars().map((c) => c.map((v) => +v.toFixed(2)))) }`, log: true }];
