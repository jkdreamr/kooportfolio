// s1+s2 as ONE render (335f + handles): the plumb drop beside Hoover Tower's door face, one pull-out, then one straight
// glide over the Quad's west-wing roofs and across the Oval's red S. Rendering both in one pass keeps villagers, water
// and light identical across the cut; render_stanford.sh splits the frames at 223 into the s1 and s2 folders (s1's
// handles are s2's first frames).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s12", frames: 335, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s12) };
