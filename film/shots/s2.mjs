// s2 (112f): the same flight continued from s1's last frame (same position, heading and speed): the same straight
// line, still gliding down, off the roof edge, out over the Oval and across the red S to the north-east lawn.
// Frames 223-334 of the s1+s2 flight table; for a cut that matches s1 exactly render s12.mjs (see render_stanford.sh).
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s2", frames: 112, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s2) };
