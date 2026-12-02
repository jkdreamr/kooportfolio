// j6: one unbroken straight flight down the Han at constant speed, the lens held on N Seoul Tower: skim the
// water, under the bridge deck through its middle span (piers at z 29.4 and 36.6), then one climb over the
// north bank. The line is straight in plan (33 degrees north of west, the steepest that threads the span).
// [Cities: Skylines Parklife 0:22; launch-films device 14, OP-XY 36.30-46.97]
import { koreaFlight } from "./_korea_night.mjs";
import { PASS, J6_OUT, moonTick } from "./_rings.mjs";

// Ring chain: the lens holds the point beside the tower deck that the moon flight (ring_moon) passes, so the
// film-only moon behind it sits at the frame centre on the out frame.
const D = [-0.839, -0.545], at = (s, y) => [10 + D[0] * s, y, 33 + D[1] * s]; // s = metres past the bridge centre
const shot = koreaFlight({
  id: "j6",
  frames: 223,
  points: [at(-14, -1.75), at(9, -1.75), at(38, 9.5)],
  flight: { fov: 66, posSmooth: 0.12, hold: PASS },
  tick: moonTick,
});
const out = shot.table[223].pos;
if (out.some((v, i) => Math.abs(v - J6_OUT[i]) > 0.01)) throw new Error("j6: out position moved; update J6_OUT in _rings.mjs to " + out.map((v) => +v.toFixed(3)));
export default shot;
