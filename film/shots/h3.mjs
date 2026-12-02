// h3: ONE TAKE part 2. Out of the canopy, bank onto the main street, head height past lamps and doors to the theater door.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { TAKE } from "./_take.mjs";
const frames = 223;
export default homeShot({
  id: "h3", frames, hours: [6.3, 6.7], near: 0.12, warm: 20,
  // The cat keeps to the hidden avatar: park the avatar on the street; then run on so world time follows h2.
  extraSetup: "window.__film.teleport(-9, -16.6); home.warm(3.717)",
  extraFrame: flightFrames(TAKE, 223, frames),
});
