// s11 (111f): one straight street-level run west along the frontage, over the villagers, while the hour runs
// 18.4 -> 21.5, so windows, lanterns and lamp halos come on during the run. Level horizon, constant speed.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s11", frames: 111, pageSetup, setup: enterStanford(18.4), frame: tableFrame(tables.s11, { hour: (t) => 18.4 + Math.min(1, t / (111 / 60)) * 3.1 }) };
