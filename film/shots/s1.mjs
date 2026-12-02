// s1 (223f): the Zelda fall. Rolling vertical drop from above the island down the north face of Hoover Tower,
// flaring out level through the gap between the arts building and the Quad's west wing. Same flight as s2.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { flyFrame } from "./_fly.mjs";
import { fall, S1_FRAMES } from "./_stanford_paths.mjs";
export default { id: "s1", frames: S1_FRAMES, pageSetup, setup: enterStanford(17.6), frame: flyFrame(fall, { hour: "17.6" }) };
