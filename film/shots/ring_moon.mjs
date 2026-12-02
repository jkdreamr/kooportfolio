// Ring join OUT (RINGS.md): carries on from j6's last frame, straight up over the city past the east side of
// N Seoul Tower's deck and into the moon until moon white fills the lens. Constant speed, moon at frame centre.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, MOON, J6_OUT, moonTick } from "./_rings.mjs";

const A = J6_OUT, C = MOON.centre, L = Math.hypot(...C.map((v, i) => v - A[i]));
const END = (L - 0.5 * MOON.radius) / L; // last frame: inside the moon
export default koreaFlight({
  id: "ring_moon",
  frames: 134,
  // Target far beyond the moon on the same line (the lens never turns); the handles hold inside the moon.
  table: ringTable("ring_moon", A, A.map((v, i) => v + (C[i] - v) * END), A.map((v, i) => v + (C[i] - v) * 20), { frames: 134, along: (u) => Math.min(u, 1) }),
  tick: moonTick,
});
