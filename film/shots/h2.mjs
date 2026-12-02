// h2: continues h1's line past the south-east falls and the water wheel, over the rim to roof height (see _take.mjs).
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { fly, H1, H2 } from "./_take.mjs";
export default homeShot({ id: "h2", frames: H2, hours: [5.9, 6.3], near: 0.12, warm: 20, extraFrame: flightFrames(fly, H1, H2, 10) });
