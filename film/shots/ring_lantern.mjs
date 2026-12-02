// Ring join IN (RINGS.md): starts inside a red paper lantern (flat #FF7A1A) and pulls straight back out of it
// down the food street at the run's 12 m/s, the lantern held at the frame centre. No ease.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, LANTERN, lanternTick } from "./_rings.mjs";

const [x, y, z] = LANTERN.centre, V = 12 / 60;
export default koreaFlight({
  id: "ring_lantern",
  frames: 32,
  table: ringTable("ring_lantern", [x + 0.12, y, z], [x + 0.12 + V * 31, y, z], LANTERN.centre, { frames: 32, fov: 68 }),
  tick: lanternTick,
});
