// s1+s2 as ONE render (335f + handles): opens already falling down Hoover Tower's door face, one pull-out, the alley,
// then one arc right over the Oval past the red S. One table, one pass. No covers: frame 0 is picture.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix } from "./_stanford_fix.mjs";
export default { id: "s12", frames: 335, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s12, { fx: alleyFix }) };
