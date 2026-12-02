// s11 (111f): one street-level run (frontage street west, then down the Oval's west side past its lamp posts)
// while the hour runs 18.4 -> 21.5, so windows, lanterns and lamp halos come on during the run.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { flyFrame } from "./_fly.mjs";
import { street } from "./_stanford_paths.mjs";
export default { id: "s11", frames: 111, pageSetup, setup: enterStanford(18.4), frame: flyFrame(street, { hour: (t) => 18.4 + Math.min(1, t / (111 / 60)) * 3.1 }) };
