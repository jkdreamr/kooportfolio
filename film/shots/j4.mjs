// j4: slam into neon night. Head-height run west across the Sejong plaza: through the gap between the two
// granite planters, the statue flock lifting on the right, then one left arc across the statue's front.
// [Zelda 2:47]
import { koreaFlight } from "./_korea_night.mjs";

export default koreaFlight({
  id: "j4",
  frames: 112,
  points: [[-5.9, 1.6, -4.6], [-11.5, 1.5, -4.65], [-16.5, 1.55, 4.4]],
  flight: { fov: 68, posSmooth: 0.22, dirSmooth: 0.66, pitch: 0.04 },
  // The real flock lifts when the walker comes within 3 m. The hidden avatar is put inside that radius (on the
  // far side, out of reach of the "Scatter" prop so no prompt opens) a third of a second in, so the birds are
  // climbing through lens height as the camera reaches them.
  tick: function (t, f, fps, k) { if (t >= 0.3 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -8.9); } },
});
