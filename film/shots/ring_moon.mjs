// Ring join: from head height on the plaza straight at the moon, past N Seoul Tower's deck, until the moon
// fills the lens. Constant speed, moon centre at the frame centre.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, MOON, moonTick } from "./_rings.mjs";

const A = [10, 2, -12], C = MOON.centre, L = Math.hypot(...C.map((v, i) => v - A[i]));
const END = (L - 0.5 * MOON.radius) / L; // last frame: inside the moon
export default koreaFlight({
  id: "ring_moon",
  frames: 56,
  // Target far beyond the moon on the same line (the lens never turns); the handles hold inside the moon, all white.
  table: ringTable("ring_moon", A, A.map((v, i) => v + (C[i] - v) * END), A.map((v, i) => v + (C[i] - v) * 20), { along: (u) => Math.min(u, 1) }),
  tick: moonTick,
});
