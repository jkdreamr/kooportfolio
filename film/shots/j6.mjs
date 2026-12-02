// j6: skim the Han just above the water, straight under the bridge deck between its piers, then one
// right arc climbing over the plaza and past N Seoul Tower. [Cities: Skylines Parklife 0:22]
import { koreaFlight } from "./_korea_night.mjs";

export default koreaFlight({
  id: "j6",
  frames: 223,
  points: [[32, -1.75, Number(process.env.J6_Z0 ?? 33.2)], [5.5, -1.75, 33], [-33, 22, -36]],
  flight: { fov: 66, posSmooth: 0.16, dirSmooth: 0.75 },
});
