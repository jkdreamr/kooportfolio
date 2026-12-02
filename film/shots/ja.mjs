// Opening v4 (owner: no paper look). 558 frames at 30 fps, ONE shot, one table (the pa camera of _pop.mjs), full colour
// from frame 0: the three islands at dawn, the site's passenger jet overtakes the lens as the page rip clears (film frame
// ~223), leads the dive to Home, then climbs away over the airport as the camera lands behind the reader villager,
// follows him 4 s, passes him and runs north up the east lane.
// FILM-ONLY: far islands are frozen mesh copies (_open.mjs FAR); the jet is a flying copy of the parked one (jet.mjs).
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { FAR } from "./_open.mjs";
import { JET } from "../harness/jet.mjs";
import { LETTERS, letterFrames } from "../harness/letters.mjs";
import { TA_TAB, NA, NB, EXTRA, TITLE, BAR, BEAT } from "./_pop.mjs";
const N = NA + NB, sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), K = +(process.env.TK || 1), fr = (n) => (K > 1 ? Math.floor(n / K) : n);
// Jet offset from the lens in the camera's frame (ahead, right, up), table frames (60 fps).
export const IN = [400, 470], OUT = [585, 720];
const off = (f) => { const a = sm((f - IN[0]) / (IN[1] - IN[0])), o = sm((f - OUT[0]) / (OUT[1] - OUT[0])); return [-14 + 34 * a - 4 * sm((f - 480) / 100) + 150 * o * o, 1.5 * (1 - a) + 70 * o * o, 3.2 - 5 * a + 45 * o]; };
const P = TA_TAB.map((c, f) => { const d = c.target.map((v, i) => v - c.pos[i]), l = Math.hypot(...d), w = d.map((v) => v / l), rl = Math.hypot(w[0], w[2]), r = [-w[2] / rl, 0, w[0] / rl], u = [r[1] * w[2] - r[2] * w[1], r[2] * w[0] - r[0] * w[2], r[0] * w[1] - r[1] * w[0]], o = off(f); return c.pos.map((v, i) => +(v + w[i] * o[0] + r[i] * o[1] + u[i] * o[2]).toFixed(3)); });
const BANK = P.map((_, f) => +(-0.55 * sm((f - OUT[0]) / 60) * (1 - sm((f - OUT[1] + 40) / 40))).toFixed(3));
const kk = (code) => (K > 1 ? code.replace(/Math\.round\(t \* 60\)/g, "Math.round(t * 60) * " + K) : code);
const FRAME = kk(`{ const P = ${JSON.stringify(P)}, B = ${JSON.stringify(BANK)}, i = Math.min(P.length - 9, Math.round(t * 60)), fog = window.__qa.scene.fog; if (fog) { fog.near = 5000; fog.far = 9000; }
  if (i < ${IN[0]} || i > ${OUT[1]}) window.__jet.hide(); else window.__jet.set(P[i], P[i + 8], B[i]); }`);
const SETUP = `${FAR}; ${JET}; { const m = await import("/src/game/core/npcState.ts"); window.__rd = m.activeNpcCrowd("home").find((e) => e.npc.id === "reader"); } home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) window.__film.step(1000 / 30); home.skip = false; ${LETTERS}; window.__letters.add(${JSON.stringify(TITLE)})`;
export default homeShot({ id: "ja", frames: fr(N), preroll: 100000, hours: [6.2, 6.2], warm: 20, near: 0.3, extraSetup: SETUP, extraFrame: flightFrames((f) => TA_TAB[Math.min(TA_TAB.length - 1, f * K)], 0, fr(N), K > 1 ? 0 : 10) + FRAME + kk(letterFrames("home", NA + Math.round(2 * BAR), BEAT)) });
