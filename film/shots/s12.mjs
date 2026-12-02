// s1+s2 as ONE render (335f + handles): the fall down Hoover Tower's door face, one pull-out, the alley, then one arc
// right over the Oval past the red S. Rendering both in one pass keeps villagers, water and light identical across
// the cut; render_stanford.sh splits the frames at 223 into the s1 and s2 folders (s1's handles are s2's first frames).
// Ring chain: opens behind the gold cover (ringIn) and ends flying into a dark round arch on the Oval (30 fps frames 164-166 are dark).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix, ringIn, both, portal, DARK } from "./_stanford_fix.mjs";
export default { id: "s12", frames: 335, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s12, { fx: both(alleyFix, ringIn, portal(DARK, tables.s12, 332, 1.4, { rim: true })) }) };
