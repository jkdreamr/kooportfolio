/**
 * Han River life: the ferry's timetable, the swan boats, the cyclists'
 * loops, the picnic mats and the convenience-store ramen cooker. Pure
 * layout and timing (tests/hanRiver.test.ts); world/korea/HanRiverLife.tsx
 * draws it all in two instanced meshes.
 */

import { fountainShow, SHOW_DUSK, SHOW_EVERY, SHOW_SECONDS } from "./fountainShow";

// --- Fountain show (the bridge reads fountainShow) ----------------------
/** Starts a show now (seconds on the frame clock). */
export function startFountainShow(now: number) {
  fountainShow.until = now + SHOW_SECONDS;
}

/** Seconds left in the running show (0 when none). */
export function showLeft(now: number, night: number) {
  if (now < fountainShow.until) return fountainShow.until - now;
  return night >= SHOW_DUSK && now % SHOW_EVERY < SHOW_SECONDS
    ? SHOW_SECONDS - (now % SHOW_EVERY)
    : 0;
}

// --- Ferry ----------------------------------------------------------------
/** Cruise lane in the south channel, between the bridge and the bank. */
export const FERRY_LANE_Z = 40.8;
export const FERRY_LENGTH = 5.6;
export const FERRY_WIDTH = 2;
/** Its pier on the south bank and where visitors board. */
export const FERRY_PIER_X = 20;
export const FERRY_BOARD: readonly [number, number] = [FERRY_PIER_X, 45.3];
/** Where a rider stands on the aft deck (ferry-local z). */
export const FERRY_RIDER_Z = -1.55;
const EAST = Math.PI / 2,
  WEST = (3 * Math.PI) / 2;
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
/** [start s, end s, from x, to x, from heading, to heading] */
const FERRY_TIMETABLE = [
  [0, 10, FERRY_PIER_X, FERRY_PIER_X, EAST, EAST],
  [10, 30, FERRY_PIER_X, 52, EAST, EAST],
  [30, 36, 52, 52, EAST, WEST],
  [36, 66, 52, -4, WEST, WEST],
  [66, 72, -4, -4, WEST, WEST + Math.PI],
  [72, 86, -4, FERRY_PIER_X, EAST + 2 * Math.PI, EAST + 2 * Math.PI],
] as const;
export const FERRY_CYCLE = 86;
/** Boarding closes this long before it sails. */
export const FERRY_BOARD_CLOSE = 1.5;
const DOCK_END = FERRY_TIMETABLE[0][1];

export type FerryState = {
  x: number;
  z: number;
  heading: number;
  /** Seconds until it sails, while at the pier; else 0. */
  boardingLeft: number;
  /** Seconds until it is back at the pier (0 while there). */
  backIn: number;
};
/** The ferry at time `t` (seconds). Writes into `out` (no allocation). */
export function ferryAt(t: number, out: FerryState): FerryState {
  const c = ((t % FERRY_CYCLE) + FERRY_CYCLE) % FERRY_CYCLE;
  for (const [a, b, x0, x1, h0, h1] of FERRY_TIMETABLE) {
    if (c >= b) continue;
    const k = smooth((c - a) / (b - a));
    out.x = x0 + (x1 - x0) * k;
    out.heading = h0 + (h1 - h0) * k;
    break;
  }
  out.z = FERRY_LANE_Z;
  out.boardingLeft = c < DOCK_END ? DOCK_END - c : 0;
  out.backIn = c < DOCK_END ? 0 : FERRY_CYCLE - c;
  return out;
}
export const canBoard = (s: FerryState) => s.boardingLeft > FERRY_BOARD_CLOSE;

// --- Swan boats -----------------------------------------------------------
/** Pedal swans paddling slow ovals in the north channel. */
export const SWANS = [
  { cx: 6, cz: 25.6, rx: 4.2, rz: 1.5, speed: 0.11, phase: 0, color: "#f4f1e8" },
  { cx: 19, cz: 26.2, rx: 4.8, rz: 1.3, speed: -0.09, phase: 2.1, color: "#f6e6ea" },
  { cx: 33, cz: 25.4, rx: 4, rz: 1.6, speed: 0.1, phase: 4, color: "#f4f1e8" },
  { cx: 46, cz: 26, rx: 4.6, rz: 1.4, speed: -0.12, phase: 1.2, color: "#fff3cf" },
] as const;
export const SWAN_WATER_Y = -2.3;

// --- Cyclists -------------------------------------------------------------
/** Stadium loops on the red cycle lanes: x from/to, lane centre z. */
export const CYCLE_LOOPS = [
  { x0: -10, x1: 60, z: 15.8 },
  { x0: -12, x1: 48, z: 50 },
] as const;
export const CYCLE_LANE_HALF = 0.42;
export const CYCLISTS = [
  { loop: 0, speed: 3.4, offset: 0, jersey: "#d94f3d", helmet: "#f2efe8" },
  { loop: 0, speed: 2.8, offset: 60, jersey: "#2f6fb0", helmet: "#22252b" },
  { loop: 0, speed: 3.1, offset: 105, jersey: "#e2b33c", helmet: "#f2efe8" },
  { loop: 1, speed: 3, offset: 20, jersey: "#3c8a63", helmet: "#f2efe8" },
  { loop: 1, speed: 2.6, offset: 80, jersey: "#8a4fa8", helmet: "#22252b" },
] as const;

export type Placed = { x: number; z: number; heading: number };
/** Position on a stadium-shaped loop at arc length `s`. */
export function onLoop(
  loop: (typeof CYCLE_LOOPS)[number],
  s: number,
  out: Placed,
): Placed {
  const r = CYCLE_LANE_HALF,
    straight = loop.x1 - loop.x0,
    arc = Math.PI * r,
    total = 2 * straight + 2 * arc;
  let d = ((s % total) + total) % total;
  if (d < straight) {
    out.x = loop.x0 + d;
    out.z = loop.z + r;
    out.heading = EAST;
    return out;
  }
  d -= straight;
  if (d < arc) {
    const a = d / r;
    out.x = loop.x1 + r * Math.sin(a);
    out.z = loop.z + r * Math.cos(a);
    out.heading = EAST + a;
    return out;
  }
  d -= arc;
  if (d < straight) {
    out.x = loop.x1 - d;
    out.z = loop.z - r;
    out.heading = WEST;
    return out;
  }
  const a = (d - straight) / r;
  out.x = loop.x0 - r * Math.sin(a);
  out.z = loop.z - r * Math.cos(a);
  out.heading = WEST + a;
  return out;
}

// --- Picnic mats and the ramen cooker (engine-side, tiny) ----------------
export {
  PICNIC_MATS,
  PICNIC_SEATS,
  PICNIC_SEAT_Y,
  RAMEN_COOKER,
  RAMEN_COOKER_SPOT,
} from "./koreaRiverSpots";
