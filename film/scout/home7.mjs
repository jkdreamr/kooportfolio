import { LIB } from "../shots/_home.mjs";
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hour(6.3); 1" }, { wait: 1000, run: 5 }];
const c = { a: [[-34, 1.0, -3.6], [-14, 1.8, -8.5]], b: [[-30, 1.0, -2.6], [-12, 1.8, -8.5]], c: [[-34, 1.0, -1.5], [-14, 2.4, -11]], d: [[-32, 1.0, -3.0], [-14, 1.8, -7.5]] };
for (const k in c) steps.push({ cam: { pos: c[k][0], target: c[k][1], fov: 42 }, run: 3, shot: "h3" + k });
export default steps;
