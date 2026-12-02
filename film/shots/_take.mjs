// h1 + h2: device 3 (film/research/launch-films/REPORT.md), the stepped descent. ONE steady() path at constant speed,
// 17.8 s long: a straight fall line onto Home's south-east rim, then one arc down past the falls and the water wheel to
// street height. The film shows 8 fragments of half a beat (14 frames), each starting 1.5 s (90 path frames) after the
// last, then one continuous run from path frame 720 to the end. The stepping is a time remap of the same path, so the
// camera never moves faster or turns: PF(f) is the path frame shown at film frame f (f counted from h1's first frame).
import { steady, check } from "../harness/steady.mjs";
export const H1 = 224, H2 = 223, FRAG = 14, STEP = 90, NFRAG = 8, RUN0 = NFRAG * STEP;
export const PF = (f) => (f < NFRAG * FRAG ? Math.floor(f / FRAG) * STEP + (f % FRAG) : RUN0 + (f - NFRAG * FRAG));
const N = PF(H1 + H2 + 12);
export const TAB = steady([[96, 190, 119], [38, 47, 39], [31, 28, 28], [23, 6.5, 17], [20.3, 4.6, 8], [19.2, 3.7, 0.5], [18.6, 2.6, -10]], { frames: N, fov: 55, ahead: 10, smooth: 0.5, handles: 4 });
export const fly = (f) => TAB[Math.min(TAB.length - 1, PF(f))];
export const LINT = check(TAB, 60, { pitchRate: 60 }, "h1+h2 path");
export const RANGES = Array.from({ length: NFRAG }, (_, k) => [k * STEP, k * STEP + FRAG - 1]).concat([[RUN0, PF(H1 + H2 - 1)]]);
