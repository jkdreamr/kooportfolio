// r1 (112 f): one flight through the rooms, part 1. Cognition office (Korea): one straight line at eye level, left to
// right and in, at the Devin desks and monitors under the Cognition sign. No roll; the lens looks along the travel.
import { enter, hideAvatar, flight, tableFrame } from "./_reveal.mjs";
const TABLE = flight("r1", 112, [[-14.7, 2.3, 18.0], [-5.9, 2.15, 12.2]], { fov: 50, pitch: 6 });
export default { id: "r1", frames: 112, setup: enter("korea", "cognition", TABLE), pageSetup: hideAvatar, frame: tableFrame };
