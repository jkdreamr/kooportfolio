// x2: Korea day to night (transition #10) and into the subway, one unbroken shot. One straight line north from over
// the Han, descending across the bridge, the riverside path and the plaza, under the canopy of the district's
// real subway entrance (core/koreaSights subway) onto its steps, which darken toward the back wall: the cut to the
// station stair, already going down in the same direction. The sun drops over the first bar and the district's
// lights switch on ahead of the lens, one group per sixteenth, nearest first.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable } from "./_rings.mjs";
import { lapse, lapsePrep, BEAT } from "./_lapse.mjs";

const FRAMES = 280, SPEED = Number(process.env.X2_SPEED ?? 10.5), ENT = [-9.5, 7.5]; // entrance centre (x, z); it opens to +z
const END = [ENT[0], 0.5, ENT[1] + 0.1], SLOPE = Number(process.env.X2_SLOPE ?? 0.382), L = (SPEED * FRAMES) / 60, run = L / Math.hypot(1, SLOPE);
const START = [END[0], END[1] + run * SLOPE, END[2] + run];
const far = END.map((v, i) => v + (v - START[i]) * 20);
const table = ringTable("x2", START, END, far, { frames: FRAMES + 1, fov: 68 });
const LAPSE = { h0: 16, h1: 21.5, bar: 4 * BEAT, on0: 2 * BEAT, step: BEAT / 4, groups: 24, box: [-60, 45, -45, 14], order: [0, -1],
  off: [0.35, 0.08, 0], on: [1.5, 1.7, 1.5], tint: 0.6,
  pool: { r: 3, y: Number(process.env.X2_GROUND ?? 0.24), front: [0, 1.6], gain: 0.55, max: 70, hues: ["#ff2d95", "#19e3ff", "#ffb020", "#9d4dff", "#35ff7a", "#ff4a2e"] } };
// Film-only: the station's light spills up the stairwell. The site's entrance steps fade to a dark landing; here
// the landing and the foot of the back wall are lit the station's off-white, so the out frame is as bright as
// the station stair it cuts to.
const SPILL = `if (!k.state.spill) { k.state.spill = true; const T = window.__T, S = __qa.scene;
  const m = new T.MeshBasicMaterial({ color: "#e9e4d8", toneMapped: false, fog: false });
  for (const [x, y, z, w, h, d] of [[${ENT[0]}, 0.225, ${ENT[1]} - 1.0, 1.78, 0.03, 1.5], [${ENT[0]}, 0.5, ${ENT[1]} - 1.59, 1.8, 0.7, 0.02]]) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.name = "film-spill"; o.frustumCulled = false; S.add(o); } }
`;
const lapseTick = lapse(LAPSE), spillTick = new Function("t", "f", "fps", "k", SPILL);
const shot = koreaFlight({ id: "x2", frames: FRAMES, table, hour: 21.5, prep: lapsePrep, tick: new Function("t", "f", "fps", "k", `(${lapseTick.toString()})(t, f, fps, k); (${spillTick.toString()})(t, f, fps, k);`) });
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
