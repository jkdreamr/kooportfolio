// h2: continues h1's line past the south-east falls and the water wheel, over the rim to roof height (see _take.mjs).
// Ring chain cut: the lens ends on a red cloth banner hung across the east lane (film-only prop, _ring.mjs BANNER), 0.7 short
// of it on the last frame (flat cloth on the last 2 frames at 30 fps); the lane run (rs) starts 0.08 short of the same cloth, on the same heading (north).
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { fly, H1, H2 } from "./_take.mjs";
import { BANNER } from "./_ring.mjs";
const E = fly(H1 + 222), dl = Math.hypot(...E.target.map((v, i) => v - E.pos[i])), dir = E.target.map((v, i) => (v - E.pos[i]) / dl);
export const END = { pos: E.pos, dir };
export default homeShot({ id: "h2", frames: H2, hours: [5.9, 6.3], near: 0.12, warm: 20, extraSetup: BANNER(E.pos.map((v, i) => +(v + dir[i] * 0.7).toFixed(3)), dir), extraFrame: flightFrames(fly, H1, H2, 10) });
