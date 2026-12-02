// s1 (223f): plumb drop (launch-films device 6), lens straight down, no roll, 0.45 m off Hoover Tower's door face for
// two beats at constant speed, then one pull-out onto a straight 12 degree glide over the Quad's west-wing roofs.
// First 223 frames of the s1+s2 flight table; for a cut that matches s2 exactly render s12.mjs (see render_stanford.sh).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s1", frames: 223, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s1) };
