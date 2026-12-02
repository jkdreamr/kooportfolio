import { LIB } from "../shots/_home.mjs";
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hour(7.0); 1" }, { wait: 1000, run: 5 }];
const c = { a: [[-20, 5, -58], 38], b: [[-12, 6.5, -61], 38], c: [[-4, 8, -62], 38], d: [[6, 10, -61], 38], e: [[-22, 2.6, -52], 42], f: [[-14, 2.2, -50], 42], g: [[12, 3, -52], 42], h: [[-26, 9, -62], 34] };
for (const k in c) steps.push({ cam: { pos: c[k][0], target: [-4, 6.5, -39], fov: c[k][1] }, run: 3, shot: "th" + k });
export default steps;
