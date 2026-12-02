// s11 (178f): the day-to-night campus run. West along the frontage street over the villagers, then one arc left past
// the basketball court toward the pond by the boathouse; ends in the air, still moving. Launch-films device 13: the
// light jumps on four consecutive quarter beats (frames 70, 77, 84, 91): golden hour -> sunset -> dusk -> blue hour ->
// night with windows and lamps on. One pass, one path; only the engine's hour changes. Nothing film-only in this shot.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export default { id: "s11", frames: 178, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s11, { hour: (t) => { const f = Math.round(t * 60); return f < 70 ? 17.6 : f < 77 ? 18.4 : f < 84 ? 19.2 : f < 91 ? 20 : 21.5; } }) };
