// s13 (212f): the Main Quad. One straight push south from the Oval: the red S, THE OVAL sign, the entry arch, the Quad
// fountain, then down to Memorial Church's dark slatted door, which fills the lens on the last frame at 15.2 m/s.
// It is first seen through the O of the paper title (s12). The eight Oval lamps are lit (see lampSetup).
// Join to the run: the door covers the lens on the beat; comp_stanford.py cuts to the night run on the next frame.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { lampSetup, lampFx } from "./_stanford_fix.mjs";
const setup = async (page) => { await enterStanford(17.6)(page); await page.evaluate(`(async () => { const T = await import("/node_modules/three/build/three.module.js"); ${lampSetup(false)} return window.__lampLog; })()`).then((l) => console.log("lamps", JSON.stringify(l))); };
export default { id: "s13", frames: 212, pageSetup, setup, frame: tableFrame(tables.quad, { fx: lampFx(152) }) };
