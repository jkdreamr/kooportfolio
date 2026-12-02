// s12 (224f, 2 bars): opens on the tunnel's far end (transition #4 IN), already falling down Hoover Tower's door face;
// one pull-out into the alley. Pop-up: the wave is centred on the tower and its radius steps outward on every beat
// (tower, its plinth, the alley, the Quad wings, the Oval), the last beat throwing it past the island's edge.
import { pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix, tunnelIn, both } from "./_stanford_fix.mjs";
import { enterPop, beatSteps, GROUND } from "./_stanford_pop.mjs";
const R = beatSteps(240, [5, 9, 14, 20, 28, 40, 60, 110], 3.5, 14);
const pop = `((RR) => (f) => { __popup.set({ centre: [5.4, 54.5], radius: RR[Math.min(RR.length - 1, f)], soft: 5, ground: ${GROUND} }); })(${JSON.stringify(R)})`;
export default { id: "s12", frames: 224, pageSetup, setup: enterPop(17.6), frame: tableFrame(tables.s12, { fx: both(alleyFix, tunnelIn, pop) }) };
