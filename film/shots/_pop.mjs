// Pop-up book proof (film/POPUP.md), film bars 0-10 = 558 frames at 30 fps. Tables are 60 fps.
// pa (bars 0-6, 335 frames): one straight descent toward Home with all three islands in frame, lying flat and white.
//    On the bar-2 downbeat (frame 112) a wave fires from the centre of each island and reaches the rims by bar 3.
//    Its first 223 frames are the plate under the page rip. One ease only (speed falls once), pitch one-way.
// pb (bars 6-10, 223 frames): the main street westward at constant speed; the standing world's edge jumps ahead of the
//    camera on every beat; HOME stands up on the station lawn from the bar-8 downbeat and the camera flies through it.
// FILM-ONLY: the far islands are frozen mesh copies placed beside Home (_open.mjs FAR); their layout is invented.
import { steady, check } from "../harness/steady.mjs";
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { FAR, OFFS } from "./_open.mjs";
import { POPUP, waveRadius, aheadRadius, popFrames } from "../harness/popup.mjs";
import { LETTERS, letterFrames } from "../harness/letters.mjs";
export const BEAT = 27.905, BAR = 4 * BEAT, NA = 670, NB = 446, FOV = 50, V1 = 12.6, TD = 10.5;
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const WAY = [[236.6, 318.4, 310.6], [26, 9, 22], [20.3, 4.6, 8], [19.2, 3.7, 0.5], [18.6, 2.6, -10], [18.6, 2.3, -44]];
const L = WAY.slice(0, -1).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), LN = L - 44.5, TA = NA / 60;
export const V0 = V1 + (LN - V1 * TA) / (TD / 2);
const sm = (x) => x * x * (3 - 2 * x), speed = (t) => V1 + (V0 - V1) * (t < TD ? 1 - sm(t / TD) : 0);
const PAD = 45, dir0 = WAY[0].map((v, i) => (v - WAY[1][i]) / len(WAY[0], WAY[1])), W2 = [WAY[0].map((v, i) => v + dir0[i] * (V0 * PAD) / 60), ...WAY.slice(1)], L2 = L + (V0 * PAD) / 60;
const M = NA + 12 + 2 * PAD, cum = [0]; for (let f = 1; f <= M; f++) cum.push(cum[f - 1] + speed(Math.max(0, f - 0.5 - PAD) / 60) / 60);
export const TA_TAB = steady(W2, { frames: M, fov: FOV, ahead: 10, smooth: 0.5, handles: 0, ease: (u) => cum[Math.round(u * M)] / L2 }).slice(PAD, PAD + NA + 13);
export const LINT_A = check(TA_TAB, 60, { pitchRate: 60 }, "pa");
export const HOME_C = [-6, -18], RIM = 78, WAVE_A = waveRadius(NA + 12, Math.round(2 * BAR), Math.round(3 * BAR), RIM);
const K = +(process.env.TK || 1), fr = (n) => (K > 1 ? Math.floor(n / K) : n), tab = (T) => flightFrames((f) => T[Math.min(T.length - 1, f * K)], 0, fr(T === TA_TAB ? NA : NB), K > 1 ? 0 : 10), kk = (code) => (K > 1 ? code.replace("Math.round(t * 60)", "Math.round(t * 60) * " + K).replace("(t * 60 - ", "(t * 60 * " + K + " - ") : code);
// Stanford and Korea share one outline: centre (0, 22), radii about 85 (src/shared/world-bounds.ts); Home is about 42.
export const FAR_C = [OFFS.stanford, OFFS.korea].map((o) => [o[0], o[2] + 22]), FAR_K = 96 / RIM;
const SETUP_A = `${FAR}; ${POPUP}`;
const ARGS_A = `{ centres: ${JSON.stringify([HOME_C, ...FAR_C])}, radii: [R, R * ${FAR_K}, R * ${FAR_K}], soft: 9, ink: (() => { const x = Math.min(1, R / ${RIM}); return x * x * (3 - 2 * x); })() }`;
export const pa = homeShot({ id: "pa", frames: fr(NA), preroll: 100000, hours: [5.6, 6.2], warm: 20, near: 0.3, extraSetup: SETUP_A, extraFrame: tab(TA_TAB) + kk(popFrames(WAVE_A, ARGS_A)) });

export const VB = 8.2, POP_C = [225, -16.9], TITLE = { id: "home", text: "HOME", at: [-33.5, 0, -16.9], heading: Math.PI / 2, height: 4.4, gap: 3.6, gapAfter: 1 };
export const TB_TAB = steady([[22, 2.0, -16.9], [22 - (VB * NB) / 60, 2.0, -16.9]], { frames: NB, fov: 55, ahead: 10, smooth: 0.5, handles: 12 });
export const LINT_B = check(TB_TAB, 60, {}, "pb");
export const EDGE_B = aheadRadius(TB_TAB, POP_C, { beat: BEAT, ease: 10, lead: 12 });
export const pb = homeShot({ id: "pb", frames: fr(NB), preroll: 100000, hours: [6.3, 6.6], warm: 20, near: 0.3, extraSetup: `${POPUP}; ${LETTERS}; window.__letters.add(${JSON.stringify(TITLE)})`, extraFrame: tab(TB_TAB) + kk(popFrames(EDGE_B, `{ centre: ${JSON.stringify(POP_C)}, radius: R, soft: 3, ink: 1 }`)) + kk(letterFrames("home", Math.round(2 * BAR), BEAT)) });
