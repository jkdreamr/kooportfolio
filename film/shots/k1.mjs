// k1 (reference: "Right Up Our Alley" 0.0-7.0, night approach and in through the front door). One straight, level
// run at constant speed: off the quad walk, low across the Oval, between the palms, over the street and up the
// steps of the Kappa Sigma house; the front door swings in and the camera flies through it into the dark hallway.
// k2 continues the same move inside (the scene switch is hidden in the dark doorway).
// Film-only scene corrections (lib/ksig.mjs OPEN_FRONT_DOOR): the baked-shut door is replaced by a doorway, a
// hallway and a hinged leaf.
import { frameFn, setupFn, stanfordNight, steadyTable, OPEN_FRONT_DOOR } from "./lib/ksig.mjs";
const frames = 224;
// head height (villagers stand about 1.25 tall on ground at 0.3 to 0.5), out of the gap between the quad buildings
const cam = steadyTable("k1", [[19.7, 1.75, 50.5], [17, 1.9, 17.3]], { frames, smooth: 0.3 });
export const lint = cam.lint;
// the leaf starts to swing 1.2 s before the lens reaches the doorway and is fully open 0.25 s before it
const cross = cam.table.findIndex((c) => c[2] < 18.3);
const door = `{ const u = Math.max(0, Math.min(1, (i - ${cross - 72}) / 57)); const e = u * u * (3 - 2 * u); if (window.__ksigDoor) window.__ksigDoor.rotation.y = 1.75 * e; window.__ksigSpill?.(e); }`;
export default {
  id: "k1",
  frames,
  setup: stanfordNight,
  pageSetup: setupFn(cam, { before: "__film.hour(22);" + OPEN_FRONT_DOOR, hidden: ["village-player", "player-location-arrow"] }),
  frame: frameFn(cam, door),
};
