// Ring join OUT (RINGS.md): carries on from j6's last frame, straight up over the city past the east side of
// N Seoul Tower's deck and into the moon until moon white fills the lens. Starts at j6's speed and only accelerates (one ease-in), moon at frame centre.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, MOON, J6_OUT, J6_SPEED, moonTick } from "./_rings.mjs";

const A = J6_OUT, C = MOON.centre, L = Math.hypot(...C.map((v, i) => v - A[i]));
const END = (L - 0.5 * MOON.radius) / L; // last frame: inside the moon
const K = (J6_SPEED * (133 / 60)) / (L * END); // share of the distance flown at j6's speed
export default koreaFlight({
  id: "ring_moon",
  frames: 134,
  // Target far beyond the moon on the same line (the lens never turns); the handles hold inside the moon.
  table: ringTable("ring_moon", A, A.map((v, i) => v + (C[i] - v) * END), A.map((v, i) => v + (C[i] - v) * 20), { frames: 134, along: (u) => (u >= 1 ? 1 : K * u + (1 - K) * u * u) }),
  tick: moonTick,
});
