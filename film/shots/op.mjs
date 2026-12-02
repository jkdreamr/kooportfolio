// op: the Home opening, one table (_open.mjs). 30 fps frames 0-222 are the h0 plate, 223-392 Home's first shot.
// OPK (env) plays every OPK-th table frame for a quick look. preroll: a resumed render re-steps the world from frame 0.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { TAB, N, FAR } from "./_open.mjs";
const K = +(process.env.OPK || 1), frames = K > 1 ? Math.floor(N / K) : N;
export default homeShot({ id: "op", frames, preroll: 100000, hours: [5.6, 6.3], warm: 20, near: 0.3, extraSetup: FAR, extraFrame: flightFrames((f) => TAB[Math.min(TAB.length - 1, f * K)], 0, frames, K > 1 ? 0 : 10) });
