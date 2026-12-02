import { LIB } from "../shots/_home.mjs";
const cam = (o) => ({ pos: [188 - o[0], 247, 244 - o[1]], target: [-o[0], 0, -o[1]], fov: 50 });
const steps = [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hour(6.0); 1" }, { wait: 1000, run: 5 },
  { cam: cam([0, 0]), run: 3, shot: "tri_home" }, { cam: cam([-200, -120]), run: 3, shot: "tri_home_off" },
  { eval: "__film.world('stanford'); 1" }, { wait: 6000, run: 30 }, { eval: "__home.hour(6.0); __qa.game.getState().world" }, { cam: cam([0, 0]), run: 3, shot: "tri_stan" }, { cam: cam([-200, -120]), run: 3, shot: "tri_stan_off" },
  { eval: "__film.world('korea'); 1" }, { wait: 6000, run: 30 }, { eval: "__home.hour(6.0); __qa.game.getState().world" }, { cam: cam([0, 0]), run: 3, shot: "tri_kor" }];
export default steps;
