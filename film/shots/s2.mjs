// s2 (112f): continues s1's flight from the cut frame: across the Oval's red S, right into the Quad's east arcade,
// down its length between wall and pillars, out through the last arch.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { flyFrame } from "./_fly.mjs";
import { fall, S2_FRAMES, CUT } from "./_stanford_paths.mjs";
export default { id: "s2", frames: S2_FRAMES, pageSetup, setup: enterStanford(17.6), frame: flyFrame(fall, { hour: "17.6", t0: CUT }) };
