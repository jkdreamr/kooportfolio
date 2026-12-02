// s13 (156f): the Main Quad. One straight level push south from the Oval at 10.8 m/s: through the paper title STANFORD
// (2.6 m letters across the Oval at z 38, one letter per sixteenth from the bar line this shot starts on, the camera
// passing between N and F), THE OVAL sign, the entry arch, the Quad fountain, Memorial Church's front.
// Pop-up moment: the wave is measured from the camera and reaches to about z = 59, so the ground, beds and near arcades are
// inked and only the church and the far arcades are white paper; on the shot's 4th beat (frame 112) the radius runs out
// and the church takes its ink.
import { pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { enterPop, BEAT, GROUND } from "./_stanford_pop.mjs";
const T = tables.quad, F0 = Math.round(4 * BEAT), R = T.map((c, f) => { const r = 61.5 - c.pos[2]; return +(f < F0 ? r : r + 70 * (1 - Math.pow(1 - Math.min(1, (f - F0) / 24), 3))).toFixed(3); });
const fx = `((RR, Z) => (f) => { const i = Math.min(RR.length - 1, f); __popup.set({ centre: [20, Z[i]], radius: RR[i], soft: 6, ground: ${GROUND} }); __letters.pop("s", 2.5 + f / ${BEAT / 4}); })(${JSON.stringify(R)}, ${JSON.stringify(T.map((c) => +c.pos[2].toFixed(3)))})`;
const title = `__letters.add({ id: "s", text: "STANFORD", at: [20, 0.35, 38], heading: Math.PI, height: 2.6, gap: 2.0, gapAfter: 3 })`;
export default { id: "s13", frames: 156, pageSetup, setup: enterPop(17.6, title), frame: tableFrame(tables.quad, { fx }) };
