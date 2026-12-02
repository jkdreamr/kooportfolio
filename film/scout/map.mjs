// Top-down map of the village around the Picture House (north = +z is DOWN the picture; x grows to the RIGHT... check with the marker poles).
import { LIB } from "../shots/_home.mjs";
const POLES = `{ const T = await import("/node_modules/three/build/three.module.js"); const add = (x, z, c) => { const m = new T.Mesh(new T.BoxGeometry(0.5, 12, 0.5), new T.MeshBasicMaterial({ color: c })); m.position.set(x, 6, z); window.__qa.scene.add(m); };
  for (let x = -50; x <= 20; x += 10) for (let z = -40; z <= 30; z += 10) add(x, z, x === 0 && z === 0 ? "#ff00ff" : x === -20 && z === -20 ? "#00ffff" : z === 0 ? "#ff0000" : x === 0 ? "#0000ff" : "#ffffff"); 1 }`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(9); 1" }, { wait: 1500, run: 5 }, { eval: `(async () => ${POLES})()` },
  { cam: { pos: [-15, 95, -5], target: [-15, 0, -5.01], fov: 40, roll: 0 }, run: 1, shot: "map" },
  { cam: { pos: [-20, 45, -14], target: [-20, 0, -14.01], fov: 40, roll: 0 }, run: 1, shot: "mapnear" }];
