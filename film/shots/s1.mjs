// s1 (223f): the Zelda fall. Steep drop from above the island past the east face of Hoover Tower, one slow roll
// to level, pulling out into the gap between the arts building and the Quad's west wing. One heading throughout.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s1", frames: 223, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s1) };
