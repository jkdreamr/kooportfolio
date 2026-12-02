// Home tour (owner review of the v3 cut): long, low, level, straight forward runs at constant speed past real places.
// ha: the south lane eastward, from the west rim past the Go house, Kitchen and Stadium backs, the cat's route, the
//     allotments and the market pergola, toward the airfield.
// hb: the main street westward past the Study, Writing house, Beat Lab and the Picture House front, villagers on the
//     street, ending at the station platform where the train leaves.
// TK (env) plays every TK-th table frame for a quick look.
import { steady, check } from "../harness/steady.mjs";
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
export const RUNS = {
  ha: { way: [[-41, 1.7, -5], [37, 1.7, -5]], frames: 400, hours: [6.4, 6.8] },
  hb: { way: [[36, 1.7, -16.5], [-38, 1.7, -16.5]], frames: 420, hours: [6.9, 7.3] }
};
export function tour(id) {
  const r = RUNS[id], tab = steady(r.way, { frames: r.frames, fov: 55, ahead: 10, smooth: 0.5, handles: 12 });
  check(tab, 60, {}, id);
  const K = +(process.env.TK || 1), frames = K > 1 ? Math.floor(r.frames / K) : r.frames;
  return homeShot({ id, frames, preroll: 100000, hours: r.hours, warm: 20, near: 0.3, extraFrame: flightFrames((f) => tab[Math.min(tab.length - 1, f * K)], 0, frames, K > 1 ? 0 : 10) });
}
