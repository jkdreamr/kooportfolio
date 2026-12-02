// s2 (112f): the same flight continued from s1's last frame (same position, heading and speed): out of the alley
// between two palms, one arc right, low across the Oval past the red S. Level horizon.
// Frames 223-334 of the s1+s2 flight table; for a cut that matches s1 exactly render s12.mjs (see render_stanford.sh).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix } from "./_stanford_fix.mjs";
export default { id: "s2", frames: 112, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s2, { fx: alleyFix }) };
