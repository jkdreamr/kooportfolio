// Home opening camera: ONE table (60 fps) from the three-island wide down to the east lane behind the reader villager,
// a 4 s follow at his pace, the pass, and the run north through HOME to the trestle lawn. Used by ja.mjs.
import { steady, check } from "../harness/steady.mjs";
export const BEAT = 27.905, BAR = 4 * BEAT, NA = 670, NB = 446, FOV = 50;
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// pa camera: one path. Phase 1 (frames 0-223): the distance left to the rim shrinks 10% per second (slow, the wave runs).
// Phase 2 (223-335): one swell of speed down to the east lane, then a flare to walking pace VEND heading north at eye
// height, which is the pose pb starts from (2.5 units behind the reader villager at the start of his leg).
export const VEND = 1.21, VRUN = 9, PASS = 18.3, FOLLOW = 240, RAMP = 90, D0 = 560, EYE = 1.5, LANE = 17.4, ZEND = -7.4, T1 = 446 / 60, TA = NA / 60;
const AIM = [24, 8, 24], DIR = [0.446, 0.655, 0.611], WAY = [AIM.map((v, i) => v + DIR[i] * D0), AIM, [18.8, 3.4, 11], [18.5, 3.0, -4.2], [LANE, EYE, ZEND], [LANE, EYE, ZEND - (VEND * FOLLOW) / 60], [PASS, EYE, -18.3], [PASS, EYE, -36], [PASS, EYE, -80]];
const L = WAY.slice(0, -1).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), LN = WAY.slice(0, 4).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), L1 = D0 * (1 - Math.exp(-0.1 * T1)), V1 = 0.1 * D0 * Math.exp(-0.1 * T1);
const shape = (a) => (t) => { if (t <= T1) return 0.1 * D0 * Math.exp(-0.1 * t); const x = (t - T1) / (TA - T1), k = sm((x - 0.42) / 0.46); return (V1 + a * sm(x / 0.5)) * (1 - k) + VEND * k; };
const dist = (v) => { let s = 0; for (let f = 0; f < NA; f++) s += v((f + 0.5) / 60) / 60; return s; };
let lo = 0, hi = 400; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (dist(shape(m)) < LN) lo = m; else hi = m; }
export const VPEAK = V1 + lo, speed = shape(lo);
const PAD = 45, W2 = [WAY[0].map((v, i) => v + DIR[i] * (speed(0) * PAD) / 60), ...WAY.slice(1)], L2 = L + (speed(0) * PAD) / 60, M = NA + NB + 60 + 2 * PAD, cum = [0];
for (let f = 1; f <= M; f++) cum.push(cum[f - 1] + (f <= PAD ? speed(0) : f - PAD > NA ? VEND + (VRUN - VEND) * sm((f - PAD - NA - FOLLOW) / RAMP) : speed((f - 0.5 - PAD) / 60)) / 60);
// While the wave runs the lens is held on the middle of the three islands (LOOK); it swings onto the path ahead during the swell.
// From table frame F0 the heading and pitch ease once (smoothstep) to level due north by F1.
export const LOOK = [-48, 0, -62], F0 = 480, F1 = 665;
export const TA_TAB = steady(W2, { frames: M, fov: FOV, ahead: 10, smooth: 0.5, handles: 0, ease: (u) => cum[Math.round(u * M)] / L2 }).slice(PAD, PAD + NA + NB + 61).map((c, f, all) => { const ang = (g) => { const q = LOOK.map((v, i) => v - all[g].pos[i]); return [Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2]))]; };
  const [y, p] = f <= F0 ? ang(f) : ang(F0).map((v) => v * (1 - sm((f - F0) / (F1 - F0)))); return { ...c, target: [c.pos[0] + 10 * Math.sin(y) * Math.cos(p), c.pos[1] + 10 * Math.sin(p), c.pos[2] - 10 * Math.cos(y) * Math.cos(p)] }; });
export const LINT_A = check(TA_TAB, 60, {}, "pa");
export const N = NA + NB, EXTRA = 17.5;
export const TITLE = { id: "home", text: "HOME", at: [PASS, 0, -33], heading: 0, height: 3, gap: 2.6, gapAfter: 1 };
