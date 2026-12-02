// r4, last 40 of 112 f (+ handles): out of the white stone bowl onto the island in low morning sun: one straight dive
// across the Home street at the kitchen's front door, the lens held on its brass doorknob (the only round doorknob on
// Home) from 18 m wide to the 0.08 m macro that r5 starts from. No pan, no roll; the view narrows geometrically.
import { enter, hideAvatarNear, knobCam, knobStep, linted, tableFrame } from "./_reveal.mjs";
const end = knobStep(0.08);
const TABLE = linted("r4b", Array.from({ length: 51 }, (_, f) => ({ ...knobCam(0.08 * Math.pow(18 / 0.08, 1 - Math.min(1, f / 40)), 0.26, end.target), hour: 7 })));
export default { id: "r4b", frames: 40, setup: enter("home", null, TABLE, 7), pageSetup: hideAvatarNear, frame: tableFrame };
