// j4: slam into neon night. Head-height run west across the Sejong plaza: threads the two granite
// planters, the statue flock bursts on the right, banks left round the statue's front, out past a lamp.
// [Zelda 2:47]
import { koreaFlight } from "./_korea_night.mjs";

export default koreaFlight({
  id: "j4",
  frames: 112,
  points: [[-5.9, 1.6, -4.6], [-9.3, 1.55, -4.65], [-12.4, 1.5, -5.8], [-14.4, 1.5, -2.0], [-15.6, 1.5, 2.2], [-18.8, 1.6, 3.2], [-22.4, 1.6, 1.0], [-25.6, 1.7, -1.6]],
  flight: { ahead: 5, fov: 68, maxRoll: 0.2, pitch: 0.05 },
  // The real flock lifts when the walker comes within 3 m. The hidden avatar is put on its far side, out of
  // reach of the "Scatter" prop so no prompt opens (prompts stalled the software GPU).
  tick: function (t, f, fps, k) { if (t >= 0 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -9.2); } },
});
