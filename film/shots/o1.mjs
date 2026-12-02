// o1 (v2): the site's page, flat and boring; then it tilts away and is a sheet of paper
// standing in the dawn sky. [Boring Slide: office, tower portal-in]. The blue selection box
// that grabs the word Koo is a film-layer pass (film/comp/passes/select.js) drawn over these
// frames from the per-frame page projection written to meta.json.
import { lib, KOO_BOX, SHEET } from "./_paper.mjs";
export default {
  id: "o1", kind: "paper", frames: 223, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 1100,
  frame: (t) => { __paper.discs(false); __paper.flight(t); return 1; },
  meta: eval(`(t) => ({ t, koo: __paper.project(${JSON.stringify(KOO_BOX)}), sheet: __paper.project(${JSON.stringify(SHEET)}) })`),
};
