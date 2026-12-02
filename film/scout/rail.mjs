// Sample the real journey train's track (engine position per progress) and look at rail-level and roof-level views.
import { LIB } from "../shots/_home.mjs";
const samp = `(() => { const out = []; for (let p = 0.0; p <= 0.4851; p += 0.005) { __home.seek(p); const c = __home.cars(); out.push(c[0].map((v) => +v.toFixed(2))); }
  __home.seek(0.2); const c = __home.cars(); return "RAIL" + JSON.stringify({ n: c.length, cars: c, out }); })()`;
const steps = [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(7.4); 1" }, { wait: 1500, run: 5 },
  { eval: "__home.ride(0.2).then(() => 1)" }, { eval: samp },
];
// engine at p 0.2 is near [-20,1,-54.6] heading +x; cars trail to -x.
const c = {
  lineIn: [[-2, 1.0, -47], [-2, 1.0, -60], 40], lineIn2: [[-2, 1.6, -47], [-2, 1.6, -60], 40], lineOut: [[-2, 1.0, -62], [-2, 1.0, -50], 40],
  roof: [[-34, 4.4, -53.6], [-15, 3, -54.6], 62], roof2: [[-27, 3.9, -54.6], [-10, 2.6, -54], 70], side: [[-24, 2.2, -52.2], [-10, 2.2, -54], 62], sideOut: [[-25, 2.4, -57], [-10, 2.2, -55], 62],
};
for (const k in c) steps.push({ cam: { pos: c[k][0], target: c[k][1], fov: c[k][2] }, run: 2, shot: "r_" + k });
export default steps;
