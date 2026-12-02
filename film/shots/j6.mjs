// j6: skim the Han just above the water, under the bridge deck between its piers, then climb
// over the plaza and past N Seoul Tower. [Cities: Skylines Parklife 0:22]
import { koreaFlight } from "./_korea_night.mjs";

export default koreaFlight({
  id: "j6",
  frames: 223,
  points: [[30, -1.75, 33.4], [18, -1.75, 33], [10, -1.8, 33], [1, -1.6, 32.6], [-6, 1.2, 27], [-12, 4.5, 17], [-17.5, 8, 3], [-24, 12.5, -13], [-29.5, 17, -26], [-32, 21, -38]],
  flight: { ahead: 9, fov: 66 },
});
