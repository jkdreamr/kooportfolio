// h2: ONE TAKE part 1. Whole island, dive to the south-east falls and water wheel, over the rim into a tree canopy.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { TAKE } from "./_take.mjs";
const frames = 223;
export default homeShot({ id: "h2", frames, hours: [5.9, 6.3], near: 0.12, warm: 20, extraFrame: flightFrames(TAKE, 0, frames) });
