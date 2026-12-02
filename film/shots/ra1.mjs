// Ring 2 in (proof): from the street straight at the gold disc on the Picture House poster board; the disc's centre is the
// frame centre all the way, one ease-in, level, and the flat gold fills the lens for the last 8 frames (60 fps).
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { check } from "../harness/steady.mjs";
const frames = 112, X = -20.88, Y = 2.09, Z0 = -9.3, Z1 = -20.8, HOLD = 8;
export const TAB = Array.from({ length: frames + 9 }, (_, f) => { const u = Math.min(1, f / (frames - HOLD)), z = Z0 + (Z1 - Z0) * (0.35 * u + 0.65 * u * u); return { pos: [X, Y, z], target: [X, Y, z - 8], fov: 55, roll: 0 }; });
export const LINT = check(TAB, 60, undefined, "ra1");
export default homeShot({ id: "ra1", frames, hours: [6.6, 6.7], near: 0.05, warm: 20, extraFrame: flightFrames((f) => TAB[Math.min(TAB.length - 1, f)], 0, frames, 8) });
