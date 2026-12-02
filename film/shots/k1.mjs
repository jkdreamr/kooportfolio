// k1 (treatment v2; reference: "Right Up Our Alley" 0.0-7.0, night street to the front door): race just over head height (villagers walk this street; lower clips through them)
// west along the street past the lit houses, a banked right turn at the Kappa Sigma house, up the steps and
// into the front door until the door fills the frame. k2 starts inside on the next kick (hidden join on the door).
import { flyTable, frameFn, setupFn, stanfordNight } from "./lib/ksig.mjs";
const frames = 224;
const cam = flyTable({
  frames,
  keys: [
    [44, 2.5, 21.8], [38.5, 2.5, 21.6], [33, 2.5, 21.4], [27.6, 2.5, 21.7], [22.6, 2.5, 22.4],
    [18.9, 2.45, 22.9], [17.2, 2.3, 21.6], [17, 2.1, 20.2], [17, 2.0, 19.15], [17, 2.0, 18.9],
  ],
  aim: { from: 140, to: 185, at: [17, 2.0, 17.5] },
});
export default {
  id: "k1",
  frames,
  setup: stanfordNight,
  pageSetup: setupFn(cam, { before: "__film.hour(22);", hidden: ["village-player", "player-location-arrow"] }),
  frame: frameFn(cam),
};
