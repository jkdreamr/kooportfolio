// s11 (202f): the campus run in golden-hour light. West along the frontage street over the villagers, then one arc
// left past the basketball court toward the pond by the boathouse; ends in the air, still moving. Nothing film-only.
// s11n.mjs is the same pass at night; ring_stanford.sh sweeps night across the frame with a slanted edge.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export const make = (id, hour) => ({ id, frames: 202, pageSetup, setup: enterStanford(hour), frame: tableFrame(tables.s11, { hour: String(hour) }) });
export default make("s11", 17.6);
