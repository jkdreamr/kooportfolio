// Look test for popup.mjs / letters.mjs on Home: wide at 3 wave radii, street at 2, letters half up.
import { LIB } from "../shots/_home.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
const wide = { pos: [80, 95, 95], target: [-4, 0, -18], fov: 50 }, street = { pos: [23, 2.3, -16.9], target: [-30, 2.0, -16.9], fov: 55 };
const set = (r, ink, c = "[-4, -18]") => ({ eval: `__popup.set({ centre: ${c}, radius: ${r}, soft: 6, ink: ${ink} }); 1` });
export default [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(6.2); 1" }, { wait: 1000, run: 5 },
  { eval: `(async () => { ${POPUP}; ${LETTERS}; __letters.add({ id: "home", text: "HOME", at: [0, 0, -16.9], heading: Math.PI / 2, height: 7, gap: 5, gapAfter: 1 }); return Object.keys(__popup).join() })()` },
  set(0, 0), { cam: wide, run: 3, shot: "pop_w0" }, set(30, 0.5), { cam: wide, run: 3, shot: "pop_w1" }, set(70, 1), { cam: wide, run: 3, shot: "pop_w2" },
  set(205, 1, "[200, -16.9]"), { eval: "__letters.pop('home', 2.2); 1" }, { cam: street, run: 3, shot: "pop_s0" },
  set(213, 1, "[200, -16.9]"), { eval: "__letters.pop('home', 9); 1" }, { cam: street, run: 3, shot: "pop_s1" },
  { eval: "__popup.off(); 1" }, { cam: street, run: 3, shot: "pop_s2" }
];
