// j4: slam into neon night. Head-height run west across the Sejong plaza on one straight line: through the gap
// between the two granite planters, through the statue flock as it lifts, past the back of the statue.
// [Zelda 2:47]
import { koreaFlight } from "./_korea_night.mjs";

export default koreaFlight({
  id: "j4",
  frames: 112,
  points: [[-5.9, 1.6, -4.35], [-24.2, 1.6, -6.9]],
  flight: { fov: 68, posSmooth: 0, dirSmooth: 0, pitch: 0.03 },
  // The real flock lifts when the walker comes within 3 m. The hidden avatar is put inside that radius (on the
  // far side, out of reach of the "Scatter" prop so no prompt opens) a third of a second in, so the birds are
  // climbing through lens height as the camera reaches them.
  tick: function (t, f, fps, k) { if (t >= 0.4 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -8.9); } },
});
