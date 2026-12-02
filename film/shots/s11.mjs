// s11 (111f, 4 beats): one straight street-level run west along the frontage, just over the villagers' heads, at constant
// speed. Launch-films device 13: on beat 3 the light jumps on four consecutive quarter beats (frames 56, 63, 70, 77):
// golden hour -> sunset -> dusk -> blue hour -> night with windows, lanterns and lamps on. One pass, one path; only the
// engine's hour changes, so villagers and camera are continuous across the jumps.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { basinFix, ringOpen, both, GOLD } from "./_stanford_fix.mjs";
export default { id: "s11", frames: 111, pageSetup, setup: enterStanford(17.6), frame: tableFrame(tables.s11, { fx: both(basinFix, ringOpen(GOLD)), hour: (t) => { const f = Math.round(t * 60); return f < 56 ? 17.6 : f < 63 ? 18.4 : f < 70 ? 19.2 : f < 77 ? 20 : 21.5; } }) };
