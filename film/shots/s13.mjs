// s13 (108f): the Main Quad. One straight level push south from the Oval: bikes, THE OVAL sign, the entry arch, the
// Quad fountain, Memorial Church's front. Nothing film-only in this shot.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s13", frames: 108, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.quad) };
