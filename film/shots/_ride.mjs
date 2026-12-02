// h5 + h6: device 7, hard mounts on the real train, reframed on the beat (27.875 frames), every view facing the way the
// train travels. Engine at rel 0 (body about 3.9 long, 2.1 wide), cars at rel -5.5 and -11, rail top y 1, roofs y about 4.
import { lint } from "../harness/steady.mjs";
import { mountCam } from "./_rail.mjs";
export const P0 = 0.2, H5 = 224, H6 = 223, B = 27.875;
const beat = (n) => Math.round(n * B);
export const M5 = [
  { from: 0, rel: 0.2, lat: 0, y: 4.6, pitch: -30, fov: 75 }, // over the boiler front: nose in the lower centre, sleepers run under it on the quarter beat
  { from: beat(4), rel: -3.0, lat: 0, y: 4.5, pitch: -14, fov: 60 }, // on the engine: boiler and chimney in the lower centre
];
export const M6 = [
  { from: 0, rel: -3.2, lat: 1.5, y: 1.5, pitch: 0, fov: 60 }, // wheel line, outboard of the engine
  { from: beat(2), rel: -13.6, lat: 1.45, y: 2.75, pitch: 0, fov: 60 }, // window line along the cars
  { from: beat(4), rel: -15.5, lat: 0, y: 4.75, pitch: -8, fov: 60 }, // roofs
  { from: beat(6), close: [-19, -13.0], lat: 0, y: 1.95, pitch: 0, fov: 60 }, // behind the last carriage, closing until its body covers the lens
];
// RW: the wheel-hub ring move (rb) rides a later, open stretch of the same track (no rock between lens and wheel).
export const FW = 300, RW = mountCam(P0, FW, M5, 200);
export const R5 = mountCam(P0, 0, M5, H5, { whipIn: 0 }), R6 = mountCam(P0, H5, M6, H6);
// Lint each mount separately (a reframe is a cut). Device 10: the whip is only the last 4 frames of h4; h5 opens square on the nose.
const parts = (tab, ms, n, skip = 0) => ms.map((m, i) => lint(tab.slice(Math.max(m.from, skip), ms[i + 1] ? ms[i + 1].from : n + 1)));
export const LINT = { h5: parts(R5.tab, M5, H5), h6: parts(R6.tab, M6, H6) };
