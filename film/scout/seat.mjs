// Theater with the visitor seated (the app then adds the ceiling and side walls): does the film camera still drive, is the sky gone?
import { LIB } from "../shots/_home.mjs";
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1000, run: 5 }, { eval: "__film.go('theater'); 1" }, { wait: 9000, run: 30 }, { wait: 3000, run: 30 },
  { eval: "import('/src/game/scenes/MovieTheater.tsx').then((m) => { m.useTheater.getState().sit(); return 'SEATED ' + m.useTheater.getState().seated; })" }, { wait: 3000, run: 30 }, { wait: 1000, run: 10 }];
const c = { a: [[0, 1.6, 10.2], [0, 2.5, -10]], b: [[0, 2.6, 2], [0, 3.5, -10]], c: [[0, 3.35, -5.4], [0, 3.9, -10.2]], d: [[0, 1.6, 6], [6, 3, -10]] };
for (const k in c) steps.push({ cam: { pos: c[k][0], target: c[k][1], fov: 55 }, run: 3, shot: "seat_" + k });
export default steps;
