// opp (paper session, local): op's first 223 preview frames with the pop-up wave: flat paper islands until table frame
// POP (bar-2 downbeat), then all three stand up and take ink. PINK = ink of sky/water before the pop.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { TAB, PLATE, FAR, OFFS } from "./_open.mjs";
import { POPUP } from "../harness/popup.mjs";
const K = +(process.env.OPK || 1), frames = Math.floor(PLATE / K), POP = +(process.env.POP || 223), UP = +(process.env.UP || 70), I0 = +(process.env.PINK || 0);
const SET = `${FAR}; ${POPUP}; { const c = [[-4, -18]]; for (const [w, o] of Object.entries(${JSON.stringify(OFFS)})) { const b = window.__far[w].userData.box; c.push([(b[0] + b[2]) / 2 + o[0], (b[1] + b[3]) / 2 + o[2]]); } window.__popc = c; } ${process.env.NOSH ? "window.__qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });" : ""}`;
const FR = `{ const F = t * 60 * ${K}, u = Math.min(1, Math.max(0, (F - ${POP}) / ${UP})), e = 1 - Math.pow(1 - u, 3), R = 150 * e; window.__popup.set({ centres: window.__popc, radii: [R, R, R], grounds: [0, 0, 0], soft: 10, ink: ${I0} + (1 - ${I0}) * Math.min(1, Math.max(0, (F - ${POP}) / ${UP * 1.3})) }); }`;
export default homeShot({ id: "opp", frames, preroll: 100000, hours: [5.6, 5.6 + 0.7 * PLATE / 786], warm: 20, near: 0.3, extraSetup: SET, extraFrame: flightFrames((f) => TAB[Math.min(TAB.length - 1, f * K)], 0, frames, K > 1 ? 0 : 10) + FR });
