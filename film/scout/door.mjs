// Times single frames at the h3 cameras around output frame 107 (the theater marquee), to tell a slow view from a hang.
import { LIB } from "../shots/_home.mjs";
import { TAKE } from "../shots/_take.mjs";
const steps = [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.near = 0.12; __home.hour(6.7); 1" }, { wait: 1500, run: 5 },
];
for (const n of [100, 106, 107, 108, 111]) { const c = TAKE(223 + 2 * n); steps.push({ cam: { pos: c.pos, target: c.target, fov: c.fov, roll: (c.roll * Math.PI) / 180 }, run: 1, shot: "d" + n }); }
export default steps;
