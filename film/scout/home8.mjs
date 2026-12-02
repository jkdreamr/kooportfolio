import { LIB } from "../shots/_home.mjs";
const P = [0.012, 0.05, 0.09, 0.13, 0.17, 0.21, 0.25, 0.29];
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500 }, { eval: "__home.hour(7.4); __home.warm(10); 1" }, { eval: "__home.ride(0.012).then(() => 'ok', (e) => String(e))" },
  { eval: `JSON.stringify(${JSON.stringify(P)}.map((p) => { __home.seek(p); const c = __home.cars(); return [p, c[0].map((x) => +x.toFixed(1)), c[c.length - 1].map((x) => +x.toFixed(1))]; }))` }];
const cams = { a: [[-40, 2.5, -66], 40], b: [[-30, 4, -70], 36], c: [[-30, 2.2, -44], 46], d: [[-53, 1.6, -47], 46] };
for (const p of [0.0, 0.09, 0.17, 0.25]) for (const k in cams) {
  steps.push({ eval: `(() => { __home.seek(${p}); const c = __home.cars(), E = c[0]; __film.cam = { pos: ${JSON.stringify(cams[k][0])}, target: [E[0], E[1] + 1.2, E[2]], fov: ${cams[k][1]} }; return 1; })()` });
  steps.push({ run: 2 }, { eval: `__film.frame(0,0,0.001); 1` }, { shot: `t${k}${Math.round(p * 1000)}` });
}
export default steps;
