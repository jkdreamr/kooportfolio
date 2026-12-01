/**
 * Village fill: the small things that dress Home's and Stanford's open lawns
 * (playground, laundry line, market crates, food trucks, café tables…).
 * Plain placements only, kept out of the engine chunk: the lazy
 * world/VillageFill chunk draws them, says what each does and installs their
 * walk solids (installFillSolids) as it mounts.
 */
import { setLateSolids } from "./world";
import { pondBoulderSolids, underKoreaDeck } from "../world/pondStones";

export type FillKind =
  | "lamp"
  | "bench"
  | "bed"
  | "mailbox"
  | "rack"
  | "swing"
  | "slide"
  | "crates"
  | "laundry"
  | "pond"
  | "picnic"
  | "sign"
  | "cat"
  | "doghouse"
  | "truck"
  | "chalk"
  | "cafe"
  | "frisbee"
  | "sculpture"
  | "fountain"
  | "banner"
  | "oak"
  | "palm";
/** [kind, x, z, turn about +y]. */
export type FillProp = readonly [FillKind, number, number, number];
type Rect = readonly [number, number, number, number];

const Q = Math.PI / 2;
export const VILLAGE_FILL: Record<"home" | "stanford", readonly FillProp[]> = {
  home: [
    // North-west lawn: a little playground.
    ["swing", -35, -25.5, 0],
    ["slide", -40.5, -23, 0],
    ["bench", -34.5, -22, Math.PI],
    ["lamp", -38.5, -30, 0],
    ["picnic", -39.5, -27.5, 0.3],
    // Behind the hill: washing day.
    ["laundry", -16, -46.5, 0],
    ["lamp", -24, -45.5, 0],
    ["crates", 21, -30.5, 0.2],
    // North-east lawn behind the Study.
    ["pond", 25.5, -35, 0],
    ["bench", 30.5, -30.5, Math.PI],
    ["lamp", 24.5, -29, 0],
    ["picnic", 28.5, -34.5, -0.4],
    ["bed", 19, -36.5, 0],
    // The street corner east of the stadium.
    ["rack", 16, -14.5, Q],
    ["lamp", 15.5, -9.5, 0],
    ["bed", 16.2, -6.5, 0],
    // Under the reading pergola: a little Saturday market.
    ["cafe", 6.6, -0.3, 0],
    ["cafe", 13.2, 4.6, 0],
    ["crates", 13.3, -0.6, 0.15],
    ["chalk", 4.6, 4.2, 0.5],
    ["bed", 7.2, 6.2, 0],
    // West lawn: the dog's house and a cat in the sun.
    ["doghouse", -41, -11, Q],
    ["bed", -38, -2, 0],
    ["cat", -36.5, -12.5, 0],
    ["lamp", -39, -14.5, 0],
    // South lawn by the allotments.
    ["picnic", -30.5, 6, -0.2],
    ["crates", -27.5, 3.5, 0],
    ["sign", -32.5, 2.5, 0],
  ],
  stanford: [
    // Round the telescope hill.
    ["oak", -22.5, 2, 0],
    ["oak", -21.5, 9, 0],
    ["bench", -21.5, 5.5, Q],
    ["lamp", -20.5, 12.5, 0],
    ["frisbee", -18.5, 16.5, 0],
    ["lamp", -8.5, 17, 0],
    ["picnic", -12, -3, 0.2],
    ["bench", -5, -3.5, Math.PI],
    ["oak", 0.5, -3, 0],
    ["sign", -8.5, 13.5, 0],
    ["oak", -24.5, 16, 0],
    ["cat", -7, 16.5, 0],
    ["oak", -6.5, 18.5, 0],
    ["oak", -16.5, -3.5, 0],
    ["oak", 17, 8.5, 0],
    // West lawn between the station and the court: lunch.
    ["truck", -20, 27.5, 0],
    ["cafe", -24.5, 31.5, 0],
    ["cafe", -20, 32, 0],
    ["chalk", -15.5, 30, -0.3],
    ["rack", -14.5, 34.5, 0],
    ["lamp", -26.5, 35.5, 0],
    ["oak", -27, 26.5, 0],
    ["bench", -13.5, 25.5, Math.PI],
    // West of the pond.
    ["bench", -37.5, 43, Q],
    ["lamp", -36, 40.5, 0],
    ["oak", -39.5, 47.5, 0],
    // East strip along the long walk.
    ["lamp", 48, 13, 0],
    ["palm", 48.5, 19.5, 0],
    ["bench", 48.3, 25, -Q],
    ["lamp", 48, 31, 0],
    ["palm", 48.5, 37.5, 0],
    ["oak", 41.5, 25.5, 0],
    ["oak", 48.5, 47, 0],
    ["oak", 48.5, 53, 0],
    ["oak", 49, 59, 0],
    // North of the terminal (its apron keeps the airport prompt).
    ["banner", 57, 43, 0],
    ["rack", 52, 43, 0],
    ["truck", 61.5, 44.5, 0],
    ["oak", 67, 58.5, 0],
    // South of the Quad: a lawn for lunch and a game.
    ["frisbee", 27, 68.5, 0],
    ["truck", 37.5, 70, 0],
    ["lamp", 33, 66, 0],
    ["palm", 30.9, 69.9, 0],
    ["oak", 42.5, 66, 0],
    ["sculpture", 38.5, 65.5, 0],
    // The lawn west of the Quad.
    ["oak", -4.5, 57.5, 0],
    ["oak", -4.5, 64, 0],
    ["bench", -5, 61, Q],
    // The south rim.
    ["oak", -30, 74, 0],
    ["bench", -24, 73.6, Math.PI],
    ["lamp", -18, 74, 0],
    ["fountain", -4, 72.5, 0],
    ["oak", 2.5, 73.5, 0],
    ["picnic", 30, 73.5, 0],
    ["oak", 37.5, 73.5, 0],
    ["bench", 44.5, 73.6, Math.PI],
  ],
};

/** Walk solids of each kind, [cx, cz, halfX, halfZ] in its own frame. The
 * lamps', signposts' and washing line's posts are thinner than the walker;
 * the washing hangs overhead. */
export const FILL_SOLIDS: Partial<Record<FillKind, readonly Rect[]>> = {
  bench: [[0, 0, 0.85, 0.32]],
  bed: [[0, 0, 1.2, 0.5]],
  mailbox: [[0, 0, 0.18, 0.15]],
  rack: [[0, 0, 1.05, 0.7]],
  swing: [[0, 0, 1.35, 0.8]],
  slide: [[0, 0, 0.45, 1.55]],
  crates: [[0, 0, 0.75, 0.45]],
  pond: [[0, 0, 1.7, 1.15]],
  doghouse: [[0, 0, 0.55, 0.6]],
  truck: [[0, 0, 2.25, 1.05]],
  chalk: [[0, 0, 0.35, 0.3]],
  cafe: [[0, 0, 0.95, 0.75]],
  frisbee: [
    [-2.2, 0, 0.25, 0.25],
    [2.2, 0.4, 0.25, 0.25],
    [0, -2.4, 0.25, 0.25],
  ],
  sculpture: [[0, 0, 0.7, 0.7]],
  fountain: [[0, 0, 1.35, 1.35]],
  oak: [[0, 0, 0.4, 0.4]],
  palm: [[0, 0, 0.4, 0.4]],
};

/** A local rect turned by `turn` (as Object3D.rotateY) and placed. */
export function placeRect(x: number, z: number, turn: number, [lx, lz, hw, hd]: Rect): Rect {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  const r = (n: number) => Math.round(n * 1000) / 1000 + 0;
  return [
    r(x + lx * c + lz * s),
    r(z - lx * s + lz * c),
    r(Math.abs(hw * c) + Math.abs(hd * s)),
    r(Math.abs(hw * s) + Math.abs(hd * c)),
  ];
}

export function fillSolids(world: string): Rect[] {
  const props = world === "home" || world === "stanford" ? VILLAGE_FILL[world] : [];
  return props.flatMap(([kind, x, z, turn]) =>
    (FILL_SOLIDS[kind] ?? []).map((rect) => placeRect(x, z, turn, rect)),
  );
}

let installed = false;
/** Makes the fill solid in core/world (idempotent). */
export function installFillSolids() {
  if (installed) return;
  installed = true;
  // Plus the pond's anchor boulders (world/pondStones), drawn with the fill.
  setLateSolids("home", fillSolids("home"));
  setLateSolids("stanford", fillSolids("stanford"));
  setLateSolids("stanford", pondBoulderSolids("stanford"), "pondStones");
  setLateSolids("korea", pondBoulderSolids("korea", (x, z, r) => !underKoreaDeck(x, z, r)), "pondStones");
}

/** Top of a lawn bench's seat (world y; the slats are drawn 0.66 above the 0.2 lawn). */
export const FILL_SEAT_TOP = 0.86;
