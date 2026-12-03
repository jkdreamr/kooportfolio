// Home opening camera: ONE table (60 fps) from the three-island wide down to the east lane behind the reader villager,
// a 4 s follow at his pace, the pass, and the run north through HOME to the trestle lawn. Used by ja.mjs.
import { steady, check } from "../harness/steady.mjs";
export const BEAT = 27.905, BAR = 4 * BEAT, NA = 670, NB = 446, FOV = 50;
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// pa camera: one path. Phase 1 (frames 0-223): the distance left to the rim shrinks 10% per second (slow, the wave runs).
// Phase 2 (223-335): one swell of speed down to the east lane, then a flare to walking pace VEND heading north at eye
// height, which is the pose pb starts from (2.5 units behind the reader villager at the start of his leg).
export const VEND = 1.21, VRUN = 9, PASS = 18.3, FOLLOW = 240, RAMP = 90, D0 = 330, EYE = 1.5, LANE = 17.4, ZEND = -7.4, T1 = 446 / 60, TA = NA / 60;
// The descent comes down the site jet's own final (the line x = 31 heading south onto Home's apron), then slides west to the lane.
const AIM = [33, 11, 34], DIR = [0.446, 0.655, 0.611], WAY = [AIM.map((v, i) => v + DIR[i] * D0), AIM, [20.5, 5, 8], [19.0, 3.0, -4.2], [LANE, EYE, ZEND], [LANE, EYE, ZEND - (VEND * FOLLOW) / 60], [PASS, EYE, -18.3], [PASS, EYE, -36], [PASS, EYE, -80]];
const L = WAY.slice(0, -1).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), LN = WAY.slice(0, 4).reduce((s, p, i) => s + len(p, WAY[i + 1]), 0), L1 = D0 * (1 - Math.exp(-0.1 * T1)), VA = 14, V1 = 2 * L1 / T1 - VA; // phase 1: speed builds linearly VA -> V1 over the same distance as before
const shape = (a) => (t) => { if (t <= T1) return VA + (V1 - VA) * Math.max(0, t) / T1; const x = (t - T1) / (TA - T1), k = sm((x - 0.42) / 0.46); return (V1 + a * sm(x / 0.5)) * (1 - k) + VEND * k; };
const dist = (v) => { let s = 0; for (let f = 0; f < NA; f++) s += v((f + 0.5) / 60) / 60; return s; };
let lo = 0, hi = 400; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (dist(shape(m)) < LN) lo = m; else hi = m; }
export const VPEAK = V1 + lo, speed = shape(lo);
const PAD = 45, W2 = [WAY[0].map((v, i) => v + DIR[i] * (speed(0) * PAD) / 60), ...WAY.slice(1)], L2 = L + (speed(0) * PAD) / 60, M = NA + NB + 60 + 2 * PAD, cum = [0];
for (let f = 1; f <= M; f++) cum.push(cum[f - 1] + (f <= PAD ? speed(0) : f - PAD > NA ? VEND + (VRUN - VEND) * sm((f - PAD - NA - FOLLOW) / RAMP) : speed((f - 0.5 - PAD) / 60)) / 60);
// While the wave runs the lens is held on the middle of the three islands (LOOK); it swings onto the path ahead during the swell.
// From table frame F0 the heading and pitch ease once (smoothstep) to level due north by F1.
export const LOOK = [-48, -32, -62], F0 = 480, F1 = 665;
export const TA_OLD = steady(W2, { frames: M, fov: FOV, ahead: 10, smooth: 0.5, handles: 0, ease: (u) => cum[Math.round(u * M)] / L2 }).slice(PAD, PAD + NA + NB + 61).map((c, f, all) => { const ang = (g) => { const q = LOOK.map((v, i) => v - all[g].pos[i]); return [Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2]))]; };
  const [y, p] = f <= F0 ? ang(f) : ang(F0).map((v) => v * (1 - sm((f - F0) / (F1 - F0)))); return { ...c, target: [c.pos[0] + 10 * Math.sin(y) * Math.cos(p), c.pos[1] + 10 * Math.sin(p), c.pos[2] - 10 * Math.cos(y) * Math.cos(p)] }; });
// Street run (finishing pass): table frames R0..R1 (delivered 273-444) are re-flown. Same pose and velocity at both ends
// and the same look angles per frame; the descent brakes earlier onto the lane at RUNY and runs north at VR behind the
// villager, then eases to the old pose at R1 (walking pace, eye height).
export const R0 = 546, R1 = 888, VR = 3.7, RUNY = 1.05, RUNZ = 2.5, RUNX = 18.6, laneX = (z) => RUNX + (LANE - RUNX) * sm((-7 - z) / 4.6); // RUNX clears the postbox at (17.2, -5.4)
const RUN = (() => { const A = TA_OLD[R0].pos, B = TA_OLD[R1].pos, vel = (i) => TA_OLD[i + 1].pos.map((v, k) => (v - TA_OLD[i].pos[k]) * 60), v0 = vel(R0), s0 = Math.hypot(...v0), d0 = v0.map((v) => v / s0), v1 = Math.hypot(...vel(R1));
  const P1 = [RUNX, RUNY, RUNZ], ch = len(A, P1), h = (u) => { const u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, d = u3 - u2; return A.map((v, k) => a * v + b * d0[k] * ch + c * P1[k] + d * [0, 0, -1][k] * ch * 0.6); };
  const pts = [], NS = 4000; for (let i = 0; i <= NS; i++) pts.push(h(i / NS)); const cl = [0]; for (let i = 1; i <= NS; i++) cl.push(cl[i - 1] + len(pts[i - 1], pts[i])); const LH = cl[NS], LS = RUNZ - B[2], S = LH + LS;
  const at = (s) => { if (s >= LH) { const r = S - s; const z = RUNZ - (s - LH); return [laneX(z), RUNY + (B[1] - RUNY) * sm(1 - r / 2.5), z]; } let lo = 0, hi = NS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cl[m] < s) lo = m; else hi = m; } const k = (s - cl[lo]) / (cl[hi] - cl[lo] || 1); return pts[lo].map((v, n) => v + (pts[hi][n] - v) * k); };
  const ND = 36, n = R1 - R0, spd = (p, nb) => (j) => { const x = j + 0.5; if (x > n - ND) return v1 + (VR - v1) * (1 - sm((x - (n - ND)) / ND)); return x < nb ? VR + (s0 - VR) * Math.pow(1 - x / nb, p) : VR; };
  // brake length NB (table frames) solved so the distances add up, with a fixed power-2 brake
  const tot = (nb) => { let d = 0; const f = spd(2, nb); for (let j = 0; j < n; j++) d += f(j) / 60; return d; }; let lo = 10, hi = n - ND; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (tot(m) < S) lo = m; else hi = m; }
  const f = spd(2, lo), out = [A]; let d = 0; for (let j = 0; j < n; j++) { d += f(j) / 60; out.push(at(Math.min(S, d))); } out[n] = B; return { out, NB: lo, S, LH }; })();
export const RUN_INFO = { NB: RUN.NB, S: RUN.S, LH: RUN.LH };
const TA_RUN = TA_OLD.map((c, x) => { if (x <= R0 || x >= R1) return c; const pos = RUN.out[x - R0]; return { ...c, pos, target: c.target.map((v, k) => v - c.pos[k] + pos[k]) }; });
// Re-time only (same path, same headings along it): one gradual speed change per window instead of a surge and a stall.
// Speed over [A, B] = ease(va -> vb) + D * sin^2(pi * u^p), D solved so the window still covers the same path length.
const retime = (T, A, B, p) => { const d = (i) => len(T[i], T[i + 1]) , cum = [0]; for (let i = A; i < B; i++) cum.push(cum[cum.length - 1] + len(T[i].pos, T[i + 1].pos)); const L = cum[B - A], n = B - A, va = len(T[A - 1].pos, T[A].pos), vb = len(T[B].pos, T[B + 1].pos);
  const base = (j) => va + (vb - va) * sm((j + 0.5) / n), bump = (j) => Math.sin(Math.PI * Math.pow((j + 0.5) / n, p)) ** 2; let sb = 0, sk = 0; for (let j = 0; j < n; j++) { sb += base(j); sk += bump(j); } const D = (L - sb) / sk;
  const out = T.slice(); let s = 0, lo = 0; for (let j = 1; j < n; j++) { s += base(j - 1) + D * bump(j - 1); while (lo < n - 1 && cum[lo + 1] < s) lo++; const k = Math.min(1, Math.max(0, (s - cum[lo]) / (cum[lo + 1] - cum[lo] || 1))), P = T[A + lo], Q = T[A + lo + 1];
    out[A + j] = { ...P, pos: P.pos.map((v, i) => v + (Q.pos[i] - v) * k), target: P.target.map((v, i) => v + (Q.target[i] - v) * k) }; } return out; };
export const TA_TAB = retime(retime(TA_RUN, 100, 700, 1.5), 700, 949, 1);
export const LINT_A = check(TA_TAB, 60, {}, "pa");
export const N = NA + NB, EXTRA = 17.5;
export const TITLE = { id: "home", text: "HOME", at: [PASS, 0, -30.5], heading: 0, height: 2.1, gap: 1.7, gapAfter: 1 };
