// h1 + h2: device 3 (film/research/launch-films/REPORT.md), the stepped descent. ONE steady() path at constant speed
// (12.6 units/s): a straight fall line onto Home's south-east rim, then one arc down past the falls and the water wheel
// to street height and on up the east lane. The film shows 8 fragments of half a beat (14 frames) on a long lens, each
// starting STEP path frames after the last, then one continuous run from path frame RUN0. The stepping is a time remap
// of the same path, so the camera never moves faster or turns: PF(f) is the path frame shown at film frame f (counted
// from h1's first frame). The fall line is straight, so the point it aims at (the water wheel) stays at the frame centre
// in every fragment. START drops the far part of the fall so the island is at least 60% of the frame width on frame 0.
import { steady, check } from "../harness/steady.mjs";
export const H1 = 224, H2 = 223, FRAG = 14, NFRAG = 8, START = 300, STEP = 62, RUN0 = 800, FOV0 = 24, FOV1 = 36, FOV = 55;
export const PF = (f) => (f < NFRAG * FRAG ? START + Math.floor(f / FRAG) * STEP + (f % FRAG) : RUN0 + (f - NFRAG * FRAG));
const N = PF(H1 + H2 + 12);
export const TAB = steady([[96, 190, 119], [38, 47, 39], [31, 28, 28], [23, 6.5, 17], [20.3, 4.6, 8], [19.2, 3.7, 0.5], [18.6, 2.6, -10], [18.6, 2.2, -27]], { frames: N, fov: FOV, ahead: 10, smooth: 0.5, handles: 4 });
export const fly = (f) => { const c = TAB[Math.min(TAB.length - 1, PF(f))], k = Math.floor(f / FRAG); return k < NFRAG ? { ...c, fov: FOV0 + ((FOV1 - FOV0) * k) / (NFRAG - 1) } : c; };
export const LINT = check(TAB, 60, { pitchRate: 60 }, "h1+h2 path");
export const RANGES = Array.from({ length: NFRAG }, (_, k) => [START + k * STEP, START + k * STEP + FRAG - 1]).concat([[RUN0, PF(H1 + H2 - 1)]]);
