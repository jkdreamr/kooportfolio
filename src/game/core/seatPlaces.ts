/**
 * Where you can sit: every outdoor bench and picnic table per world, and the
 * interiors' hall benches (seats.ts holds the player's seat itself).
 */
import { KOREA_FILL } from "./koreaPlaza";
import { YARD_BENCH } from "./workoutStations";
import { campus } from "./campus";
import {
  campusDistrictOffsetZ,
  campusDistrictScale,
} from "./campusDistrict";
import { hillCentre } from "./walkSurfaces";
import { railForWorld } from "./islandRail";
import { HILL_PARTS } from "./walkFloors";
import { canStand, doorsInWorld } from "./world";
import type { WorldId } from "./worlds";
import type { Seat } from "./seats";

/** A free spot to stand up onto: in front of the seat, else behind it
 * (picnic benches face their table), else to either side. */
export function standSpot(
  seat: Seat,
  world: WorldId,
  free: (x: number, z: number) => boolean = (x, z) => canStand(x, z, world),
): [number, number] {
  const fx = Math.sin(seat.face),
    fz = Math.cos(seat.face);
  for (const [ax, az] of [
    [fx, fz],
    [-fx, -fz],
    [fz, -fx],
    [-fz, fx],
  ])
    for (const d of [0.8, 1.1, 1.5, 2]) {
      const x = seat.x + ax * d,
        z = seat.z + az * d;
      if (free(x, z)) return [x, z];
    }
  return [seat.x + fx * 0.8, seat.z + fz * 0.8];
}

/** Turn a local offset about +Y (Object3D.rotateY) and add it. */
function place(
  out: Seat[],
  id: string,
  label: string,
  cx: number,
  cz: number,
  turn: number,
  lx: number,
  lz: number,
  top: number,
  face: number,
) {
  out.push({
    id,
    label,
    x: cx + lx * Math.cos(turn) + lz * Math.sin(turn),
    z: cz - lx * Math.sin(turn) + lz * Math.cos(turn),
    top,
    face,
  });
}

/** Models.Bench at (x, y, z) turned `turn`: two places on its slats. */
function parkBench(out: Seat[], id: string, x: number, y: number, z: number, turn: number) {
  for (const [i, lx] of [-0.42, 0.42].entries())
    place(out, `${id}-${i}`, "Bench", x, z, turn, lx, 0.04, y + 0.71, turn);
}

/** CommunityScenery's picnic table at (x, z): two places per bench, facing
 * the table (the middle is where villagers sit). */
function picnicTable(out: Seat[], id: string, x: number, z: number) {
  for (const side of [-1, 1])
    for (const dx of [-1.15, 1.15])
      place(out, `${id}-${side}-${dx}`, "Picnic table", x, z, 0, dx, side * 1.2, 0.865, side > 0 ? Math.PI : 0);
}

function build(world: WorldId): Seat[] {
  const out: Seat[] = [];
  // The two benches by the flag on every island (Landscape).
  parkBench(out, "flag-bench-w", -2.7, 0.2, 3.4, 0);
  parkBench(out, "flag-bench-e", 2.8, 0.2, -2.9, Math.PI);
  // The stargazing hill's summit bench.
  const [hx, hz] = hillCentre(world);
  const [bx, bz, bturn] = HILL_PARTS.bench;
  parkBench(out, "summit-bench", hx + bx, 2.3, hz + bz, bturn);
  if (world === "home") {
    // The fountain garden's two benches (Hub's Garden at the origin).
    parkBench(out, "garden-bench-w", -3, 0.15, 1.8, 0.4);
    parkBench(out, "garden-bench-e", 3, 0.15, 1.8, -0.4);
    // The reading pergola's picnic table.
    picnicTable(out, "pergola", 10, 2);
  }
  // The court pavilion's bench, wherever the court is.
  for (const door of doorsInWorld(world))
    if (door.id === "basketball")
      parkBench(out, "court-bench", door.footprint[0] + 3.8, 0.05, door.footprint[1] + 0.4, -Math.PI / 2);
  if (world === "stanford") {
    // CampusDistrictArt's stone benches: parcel units, scaled, offset, and
    // the parcel turned half round about the campus origin.
    const [sx, sy, sz] = campusDistrictScale;
    const benches: [number, number, number][] = [
      [-6, -7, -Math.PI / 2],
      [6, -7, Math.PI / 2],
      [-15.7, 22, -Math.PI / 2],
      [15.7, 22, Math.PI / 2],
      [-21.5, 25, 0],
      [-21.5, 22, Math.PI],
      [20, 23, 0],
      [26, 23, 0],
    ];
    benches.forEach(([x, z, angle], b) => {
      for (const [i, px] of [-0.6, 0.6].entries()) {
        const lx = x + px * Math.cos(angle) + 0.08 * Math.sin(angle),
          lz = z - px * Math.sin(angle) + 0.08 * Math.cos(angle);
        out.push({
          id: `quad-bench-${b}-${i}`,
          label: "Stone bench",
          x: campus.x - lx * sx,
          z: campus.z - (lz * sz + campusDistrictOffsetZ),
          top: 0.89 * sy,
          face: angle + Math.PI,
        });
      }
    });
  }
  if (world === "korea") {
    // The Hangang park benches (KoreaWorldEnvironment): backs to +z.
    for (const x of [-5, 13, 31])
      for (const [i, dx] of [-0.8, 0.8].entries())
        out.push({ id: `park-bench-${x}-${i}`, label: "Bench", x: x + dx, z: 53.4, top: 0.98, face: Math.PI });
    // The workout yard's bench (WorkoutYard): back to +z, a towel at its
    // west end and a water bottle at its east.
    out.push({ id: "yard-bench", label: "Bench", x: YARD_BENCH[0], z: YARD_BENCH[1] - 0.05, top: 0.78, face: Math.PI });
    // The benches dressing Korea's emptier corners (KOREA_FILL).
    KOREA_FILL.benches.forEach(([x, z, turn], i) => parkBench(out, `fill-bench-${i}`, x, 0.2, z, turn));
    picnicTable(out, "market-picnic-w", 31, -6.5);
    picnicTable(out, "market-picnic-e", 43, -6.5);
  } else {
    // The rail station's bench on its platform (IslandTrain): three places,
    // seat top 1.55, back to the sign, facing the platform (+z).
    const [sx, sz] = railForWorld(world).station;
    for (const [i, dx] of [-1.2, 0, 1.2].entries())
      out.push({ id: `station-bench-${i}`, label: "Bench", x: sx - 5 + dx, z: sz - 1.1, top: 1.55, face: 0 });
  }
  return out;
}

/** Interior.tsx's park benches and the Town Hall's wall benches, in room
 * coordinates (the room kits seat their own sofas and benches). */
export function indoorSeats(scene: string, room: { width: number; depth: number }): Seat[] {
  const out: Seat[] = [];
  if (scene === "theater" || scene === "stadium") return out;
  for (const side of [-1, 1]) {
    parkBench(out, `hall-bench-front-${side}`, side * (room.width / 2 - 4.5), 0, room.depth / 2 - 5.2, 0);
    if (scene !== "secret") parkBench(out, `hall-bench-back-${side}`, side * 9, 0, -room.depth / 2 + 3.5, 0);
    if (scene === "townhall") parkBench(out, `wall-bench-${side}`, side * 12.5, 0, -2, (side * Math.PI) / 2);
  }
  if (scene === "office") parkBench(out, "desk-bench", -2.5, 0, -2.7, 0);
  if (scene === "boathouse") parkBench(out, "boat-bench", 3.3, 0, -3, 0);
  return out;
}

const cache = new Map<WorldId, readonly Seat[]>();
/** Every outdoor seat in a world (built once). */
export function outdoorSeats(world: WorldId): readonly Seat[] {
  let seats = cache.get(world);
  if (!seats) {
    seats = build(world);
    cache.set(world, seats);
  }
  return seats;
}

/** Small things that happen while you sit, by time of day. */
const BEATS = {
  day: [
    "You watch the clouds drift over.",
    "A breeze moves through the leaves.",
    "Someone waves from across the path. You wave back.",
    "A bee checks your sleeve, then the flowers.",
    "You listen to the island for a while.",
  ],
  night: [
    "You count a few stars.",
    "Crickets start up somewhere near.",
    "The lamps hum softly.",
  ],
} as const;
let beat = 0;
/** The next ambient line for a seat (rotates, so it rarely repeats). */
export function seatBeat(night: boolean) {
  const lines = night ? BEATS.night : BEATS.day;
  beat = (beat + 1) % 997;
  return lines[beat % lines.length];
}
