// Ring scout A: the straight approach line to the gold disc on the theater's poster board.
import { LIB } from "../shots/_home.mjs";
const X = -20.88, Y = 2.09;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.near = 0.05; __home.hour(6.5); 1" }, { wait: 1500, run: 5 },
  ...[3, -3, -9, -14, -19.5, -20.2, -20.5].map((z) => ({ cam: { pos: [X, Y, z], target: [X, Y, z - 5], fov: 55, roll: 0 }, run: 1, shot: "line" + z }))];
