// Top-down map of the east lane (x 8..32, z -48..4). Poles every 5 units: magenta at [20,-20], red on x=20, blue on z=-20, white elsewhere. Screen up = -z.
import { LIB } from "../shots/_home.mjs";
const POLES = `{ const T = await import("/node_modules/three/build/three.module.js"); const add = (x, z, c) => { const m = new T.Mesh(new T.BoxGeometry(0.3, 14, 0.3), new T.MeshBasicMaterial({ color: c })); m.position.set(x, 7, z); window.__qa.scene.add(m); };
  for (let x = 10; x <= 30; x += 5) for (let z = -45; z <= 0; z += 5) add(x, z, x === 20 && z === -20 ? "#ff00ff" : x === 20 ? "#ff0000" : z === -20 ? "#0000ff" : "#ffffff"); 1 }`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(9); 1" }, { wait: 1500, run: 5 }, { eval: `(async () => ${POLES})()` },
  { cam: { pos: [20, 70, -22], target: [20, 0, -22.01], fov: 40, roll: 0 }, run: 1, shot: "maplane" }];
