// k1 (reference: "Right Up Our Alley" 0.0-7.0, night street to the front door). One level arc at constant speed:
// in from across the street, sweeping right past the lit houses and the villagers, straightening onto the
// Kappa Sigma front door, which fills the frame at the out point. k2 starts inside (hidden join on the door).
import { frameFn, setupFn, stanfordNight, steadyTable } from "./lib/ksig.mjs";
const frames = 224;
// quarter circle (heading west -> north) of radius R ending at END, then straight up the steps to the door
const R = 11.5, END = [17, 24.2], way = [];
for (let k = 0; k <= 12; k++) { const a = (k / 12) * (Math.PI / 2); way.push([END[0] + R * (1 - Math.sin(a)), 2.5 - 0.25 * (k / 12), END[1] + R * Math.cos(a)]); }
way.unshift([way[0][0] + 5, 2.5, way[0][2]]);
way.push([17, 2.05, 19.3]);
const cam = steadyTable("k1", way, { frames, smooth: 0.3 });
export const lint = cam.lint;
export default {
  id: "k1",
  frames,
  setup: stanfordNight,
  pageSetup: setupFn(cam, { before: "__film.hour(22);", hidden: ["village-player", "player-location-arrow"] }),
  frame: frameFn(cam),
};
