// s1 (223f): plumb drop (launch-films device 6), lens straight down, no roll. Vertical drop down the door face of Hoover Tower (belfry slits, the tree emblem and the
// centre pilaster pass about 0.45 m from the lens), one pull-out into the alley toward the Oval.
// First 223 frames of the s1+s2 flight table; for a cut that matches s2 exactly render s12.mjs (see render_stanford.sh).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix } from "./_stanford_fix.mjs";
export default { id: "s1", frames: 223, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s1, { fx: alleyFix }) };
