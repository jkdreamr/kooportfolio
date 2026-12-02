// Home tour (owner review of the v3 cut): long, low, level, straight forward runs at constant speed past real places.
// ha: the south lane eastward, from the west rim past the Go house, Kitchen and Stadium backs, the cat's route, the
//     allotments and the market pergola, toward the airfield.
// hb: the main street westward past the Study, Writing house, Beat Lab and the Picture House front, villagers on the
//     street, ending at the station platform where the train leaves.
// hc: the rear lane westward behind the shop row, past the Town Hall and the observatory mound.
// All three at about 11.8 units/s, 2.3 above the ground (over the villagers' heads).
// TK (env) plays every TK-th table frame for a quick look.
import { steady, check } from "../harness/steady.mjs";
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
export const RUNS = {
  ha: { way: [[-31, 2.3, -6.3], [34, 2.3, -6.3]], frames: 330, hours: [6.4, 6.7] },
  hc: { way: [[36, 2.6, -33.4], [-18, 2.6, -33.4]], frames: 274, hours: [6.8, 7.0] },
  hb: { way: [[23, 2.3, -16.9], [-36, 2.3, -16.9]], frames: 298, hours: [7.0, 7.3] }
};
export function tour(id) {
  const r = RUNS[id], tab = steady(r.way, { frames: r.frames, fov: 55, ahead: 10, smooth: 0.5, handles: 12 });
  check(tab, 60, {}, id);
  const K = +(process.env.TK || 1), frames = K > 1 ? Math.floor(r.frames / K) : r.frames;
  return homeShot({ id, frames, preroll: 100000, hours: r.hours, warm: 20, near: 0.3, extraFrame: flightFrames((f) => tab[Math.min(tab.length - 1, f * K)], 0, frames, K > 1 ? 0 : 10) });
}
