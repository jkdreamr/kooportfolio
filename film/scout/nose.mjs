// Candidate h5 nose mounts: stills at film frame 40 of the ride.
import { LIB } from "../shots/_home.mjs";
import { mountCam } from "../shots/_rail.mjs";
const C = [{ rel: 2.0, y: 3.3, pitch: -30 }, { rel: 1.9, y: 3.7, pitch: -38 }, { rel: 2.3, y: 3.0, pitch: -26 }];
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.near = 0.1; __home.hour(7.4); 1" }, { wait: 1500, run: 5 }, { eval: "__home.ride(0.2).then(() => 1)" }];
C.forEach((c, i) => { const r = mountCam(0.2, 0, [{ from: 0, lat: 0, fov: 60, ...c }], 60); const pr = JSON.parse(r.code.match(/PR = (\[[^\]]*\])/)[1])[40], t = r.tab[40];
  steps.push({ eval: `__home.seek(${pr}); 1` }, { cam: { pos: t.pos, target: t.target, fov: 60, roll: 0 }, run: 1, shot: "n" + i }); });
export default steps;
