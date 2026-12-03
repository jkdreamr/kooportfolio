// x1 (not in the current cut; x2 carries the time-lapse): transition #10 (film/POPUP.md), Korea day to night as a time-lapse on one street run. Main street, a straight
// line due east (+x) at constant speed, lens level and along the line. The sun drops over the first bar (the site's
// own daylight clock, 16:00 to 21:30), and the district's signs switch on in groups, one group per sixteenth note,
// each before the camera reaches it (unlit until then, then over-bright, with a pool of colour on the paving); the
// hour moves in sixteenth-note steps (16 steps), never as a fade; the last frames are the neon street at night.
// Film-only, at capture time: the clock is driven per frame, and each sign's own light values (the aLight vertex
// attribute of the site's sign material) are held dark until its sixteenth.
// [Ratchet & Clank 0:56-1:36]
import { koreaFlight } from "./_korea_night.mjs";
import { lapse, lapsePrep, BEAT } from "./_lapse.mjs";

export const RUN = { speed: Number(process.env.X1_SPEED ?? 10.5), height: 1.2, fov: 68 };
const FRAMES = 168, T = (FRAMES + 10) / 60, X0 = Number(process.env.X1_X0 ?? 8.5), Z = -14.4;
const LAPSE = { h0: 16, h1: 21.5, bar: 4 * BEAT, on0: 2 * BEAT, step: BEAT / 4, groups: 16, box: [X0 + RUN.speed * (2 * BEAT / 60) + 4, X0 + RUN.speed * T + 30, Z - 16, Z + 16], order: [1, 0],
  off: [0.35, 0.08, 0], on: [1.5, 1.7, 1.5], tint: 0.6,
  pool: { r: 3, y: Number(process.env.X1_GROUND ?? 0.24), front: [0, 2.6], gain: 0.55, max: 40, hues: ["#ff2d95", "#19e3ff", "#ffb020", "#9d4dff", "#35ff7a", "#ff4a2e"] } };
const shot = koreaFlight({
  id: "x1",
  frames: FRAMES,
  points: [[X0, RUN.height, Z], [X0 + RUN.speed * T, RUN.height, Z]],
  flight: { fov: RUN.fov, posSmooth: 0, dirSmooth: 0 },
  prep: lapsePrep,
  tick: lapse(LAPSE),
});
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
