// k1: night, the Kappa Sigma house from the lawn across the street; the camera closes on the front door,
// rising over the STANFORD sign, surging on every kick and still accelerating at the cut (bar 29 is the first frame of k2).
import { beatTable, frameFn, setupFn, stanfordNight } from "./lib/ksig.mjs";
const frames = 224;
const cam = beatTable({
  frames,
  keys: [
    { u: 0, pos: [27, 1.1, 37], target: [17, 4.6, 15], fov: 38 },
    { u: 0.4, pos: [22.3, 1.9, 30.5], target: [17, 4.0, 15], fov: 38 },
    { u: 0.7, pos: [19.0, 2.7, 25.8], target: [17, 3.0, 15], fov: 38 },
    { u: 0.88, pos: [17.6, 2.6, 23], target: [17, 2.5, 15], fov: 38 },
    { u: 1, pos: [17.1, 2.45, 20.9], target: [17, 2.2, 15], fov: 38 },
  ],
  base: (x) => (x < 0.55 ? 0.75 : 0.75 + 1.5 * ((x - 0.55) / 0.45) ** 2),
  kick: 1.1,
});
export default {
  id: "k1",
  frames,
  setup: stanfordNight,
  pageSetup: setupFn(cam, { before: "__film.hour(22);", hidden: ["village-player", "player-location-arrow"] }),
  frame: frameFn(cam),
};
