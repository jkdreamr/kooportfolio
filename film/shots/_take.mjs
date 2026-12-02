// h1 + h2: ONE steady path (film/harness/steady.mjs: no roll, one arc, lens along the travel direction, one ease),
// delivered split at the cut. h1 is the fall: high above Home's south-east side, steeply down, fast, the island filling
// the frame inside bar 1. h2 continues the same line past the south-east falls and the water wheel and over the rim to
// roof height, heading north toward the village. The heading only ever turns one way (toward north).
import { steady, check } from "../harness/steady.mjs";
export const H1 = 224, H2 = 223;
// One ease: h1 falls at about 170 units/s and eases down to 14 units/s by the cut; h2 holds that speed.
const A = 0.735; // share of the path length flown in h1
const ease = (u) => (u <= 0.5 ? A * (0.353 * 2 * u + 0.647 * (1 - (1 - 2 * u) ** 6)) : A + (1 - A) * (2 * u - 1));
export const TAB = steady([[80, 150, 97], [38, 47, 39], [31, 28, 28], [23, 6.5, 17], [20.3, 4.6, 8], [19.2, 3.7, 0.5], [18.6, 2.6, -10]], { frames: H1 + H2, fov: 55, ahead: 10, smooth: 0.5, ease, handles: 12 });
export const fly = (f) => TAB[Math.min(TAB.length - 1, f)];
export const LINT = { h1: check(TAB.slice(0, H1 + 1), 60, { pitchRate: 60 }, "h1"), h2: check(TAB.slice(H1), 60, { pitchRate: 60 }, "h2") };
