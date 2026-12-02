// Look stills for the pop-up book cut (film/POPUP.md): drop with the campus standing up, the STANFORD title on the Oval, Memorial Church rising.
import { enterStanford } from "../shots/_stanford.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const c = (t) => ({ pos: t.pos, target: t.target, fov: t.fov, near: 0.06 });
const v = (n, pos, target) => ({ shot: n, cam: { pos, target, fov: 70, near: 0.06 } });
const plan = [{ eval: hide }, { eval: `(async () => { ${POPUP}; ${LETTERS}; return 1; })()` }, { run: 1 }, v("blank", [20, 2.2, 26], [20, 2.2, 60]),
  { eval: "__popup.off(); __letters.add({ id: 's', text: 'STANFORD', at: [20, 0.35, 38], heading: Math.PI, height: 4.2, gap: 2.4, gapAfter: 3 }); __letters.pop('s', 6.3)" }, v("p_title", [20, 2.0, 22], [20, 2.0, 60]),
  { eval: "__letters.pop('s', 20)" }, v("p_title2", [20, 2.0, 30], [20, 2.0, 60]),
  ];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
