// s11u (table frames 188-201 only): the run's last frames at night as seen from under the pond's surface (film-only
// underwater set, see _stanford_fix.mjs). comp_stanford.py shows it below the waterline as the lens goes under.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { underSetup, underFx } from "./_stanford_fix.mjs";
const setup = async (page) => { await enterStanford(21.5)(page); await page.evaluate(`(async () => { ${underSetup}; return 1; })()`); };
export default { id: "s11u", frames: 202, pageSetup, setup, frame: tableFrame(tables.s11u, { hour: "21.5", fx: underFx }) };
