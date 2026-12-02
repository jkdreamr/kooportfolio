import { LIB } from "../shots/_home.mjs";
const C = [-6, -18], at = (az, d, y, ty) => ({ pos: [C[0] + d * Math.sin(az * Math.PI / 180), y, C[1] + d * Math.cos(az * Math.PI / 180)], target: [-4, ty, -10], fov: 30 });
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.discs = false; __home.hour(5.6); 1" }, { wait: 1000, run: 5 }];
for (const [n, az, d, y, ty] of [["a", 320, 160, 12, -9], ["b", 320, 160, 30, -6], ["c", 320, 160, 55, -4], ["d", 320, 120, 30, -6], ["e", 345, 150, 40, -6], ["f", 300, 150, 40, -6], ["g", 320, 110, 6, -8]])
  steps.push({ cam: at(az, d, y, ty), run: 4, shot: "h1" + n });
export default steps;
