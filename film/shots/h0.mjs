// h0: plate for the paper session's opening. The same straight fall line, speed (13.97 units/s) and 24 degree lens as h1,
// from 300 path frames further out (island small) and continuous; its frame 300 (60 fps) is exactly h1's frame 0.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { TAB, START, FOV0 } from "./_take.mjs";
export const frames = START;
export default homeShot({ id: "h0", frames, hours: [5.6, 5.6], warm: 20, extraFrame: flightFrames((f) => ({ ...TAB[Math.min(START, f)], fov: FOV0 }), 0, frames, 0) });
