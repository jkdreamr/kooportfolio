// s2 (112f): straight down the east Quad arcade, pillars passing on the right, then one arc right as it bursts
// out over the Oval past the red S. Level horizon.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s2", frames: 112, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s2) };
