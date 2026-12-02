// Scout for the designed joins: Memorial Church's round emblem, the low sun west of the frontage street, the O of the paper title.
import { enterStanford } from "../shots/_stanford.mjs";
import { LETTERS } from "../harness/letters.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const v = (n, pos, target, fov = 70) => ({ shot: n, cam: { pos, target, fov, near: 0.06 } });
const plan = [{ eval: hide }, { eval: `(async () => { ${LETTERS}; return 1; })()` }, { run: 1 },
  v("ch1", [20, 3, 50], [20, 5, 62]), v("ch2", [20, 5, 56], [20, 6, 62]), v("ch3", [20, 7, 58], [20, 7, 62]),
  v("sun1", [22, 3, 21.7], [12, 5, 21.7]), v("sun2", [22, 3, 21.7], [12, 8, 21.7]), v("sun3", [22, 3, 21.7], [12, 5, 16]), v("sun4", [22, 3, 21.7], [12, 5, 27]),
  { eval: "__letters.add({ id: 's', text: 'STANFORD', at: [20, 0.35, 38], heading: Math.PI, height: 6 }); __letters.pop('s', 30)" },
  v("o1", [20, 2.5, 26], [20, 2.5, 60]), v("o2", [12, 1.3, 36], [20, 3, 30]),
];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
