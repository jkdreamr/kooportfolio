/**
 * Han River life: the ferry's timetable, the swan boats, the cyclists'
 * loops, the picnic mats and the convenience-store ramen cooker. Pure
 * layout and timing (tests/hanRiver.test.ts); world/korea/HanRiverLife.tsx
 * draws it all in two instanced meshes.
 */

import { fountainShow, SHOW_DUSK, SHOW_EVERY, SHOW_SECONDS } from "./fountainShow";
import { KOREA_COAST, KOREA_RIVER_MOUTH } from "./koreaDistrict";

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
/** Cruise lane along the south bank, east of the bridge. */
export const FERRY_LANE_Z = 40.8;
export const FERRY_LENGTH = 5.6;
export const FERRY_WIDTH = 2;
/** Its pier on the south bank and where visitors board. */
export const FERRY_PIER_X = 20;
export const FERRY_BOARD: readonly [number, number] = [FERRY_PIER_X, 45.3];
/** K answers anywhere along the pier and the docked boat, by footprint
 * ([cx, cz, halfX, halfZ], the deck drawn by world/korea/HanRiverLife), not
 * only at its bank end: the same reach as the other doorless things. */
export const FERRY_ZONES: readonly (readonly [number, number, number, number])[] = [
  [FERRY_PIER_X, 42.75, 1.3, 1.95],
  [FERRY_PIER_X, FERRY_LANE_Z, FERRY_LENGTH / 2, 1],
];
export const FERRY_REACH = 1.6;
/** Within reach of the pier or the boat alongside it. */
export function nearFerry(x: number, z: number) {
  for (const [cx, cz, hx, hz] of FERRY_ZONES)
    if (Math.hypot(Math.max(0, Math.abs(x - cx) - hx), Math.max(0, Math.abs(z - cz) - hz)) < FERRY_REACH) return true;
  return false;
}
/** On the pier's deck (not the bank). */
export const onPier = (x: number, z: number) => Math.abs(x - FERRY_PIER_X) < 1.3 && z < 44.7;
/** Where a rider stands on the aft deck (ferry-local z). */
export const FERRY_RIDER_Z = -1.55;
const EAST = Math.PI / 2,
  WEST = (3 * Math.PI) / 2;
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
/** [start s, end s, from x, to x, from heading, to heading] */
/** Where it turns back toward its pier: clear of the bridge (deck to x 13). */
const FERRY_WEST = 17.4;
const FERRY_TIMETABLE = [
  [0, 10, FERRY_PIER_X, FERRY_PIER_X, EAST, EAST],
  [10, 30, FERRY_PIER_X, 52, EAST, EAST],
  [30, 36, 52, 52, EAST, WEST],
  [36, 62, 52, FERRY_WEST, WEST, WEST],
  // Bow round through the north: open water, not the embankment.
  [62, 68, FERRY_WEST, FERRY_WEST, WEST, EAST],
  [68, 76, FERRY_WEST, FERRY_PIER_X, EAST, EAST],
  [76, 86, FERRY_PIER_X, FERRY_PIER_X, EAST, EAST],
] as const;
export const FERRY_CYCLE = 86;
/** Boarding closes this long before it sails. */
export const FERRY_BOARD_CLOSE = 1.5;
/** It sails at DOCK_END and is back alongside at FERRY_HOME. */
const DOCK_END = FERRY_TIMETABLE[0][1];
export const FERRY_HOME = 76;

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
  out.boardingLeft = c < DOCK_END ? DOCK_END - c : c >= FERRY_HOME ? FERRY_CYCLE - c + DOCK_END : 0;
  out.backIn = out.boardingLeft ? 0 : FERRY_HOME - c;
  return out;
}
export const canBoard = (s: FerryState) => s.boardingLeft > FERRY_BOARD_CLOSE;

// --- The Silver River cruise ---------------------------------------------
// With a rider aboard the ferry does not turn round at the east end: it
// sails out through the water gate, off the island's edge and round a loop
// of sky river (the Milky Way is 은하수, "the silver river"), then home.
// The detour leaves the timetable at second 30 (x 52, heading east) and
// rejoins it at second 36 of the next cycle (x 52, heading west).
/** The timetable second the cruise leaves at. */
export const CRUISE_LEAVE = 30;
export const CRUISE_SECONDS = 6 + FERRY_CYCLE;
export const RIVER_Y = -2.3;
/** The channel cut from the river's east end through the bank (z span),
 * the lifting bridge that carries the promenade over it (x span) and the
 * coast, where the water falls off the island. */
export const MOUTH = { ...KOREA_RIVER_MOUTH, x0: 62, gate: 73.4 } as const;
/** Where the east coast crosses latitude `z`: the lip the river falls from. */
export function coastX(z: number) {
  let x = 76;
  KOREA_COAST.forEach(([ax, az], i) => {
    const [bx, bz] = KOREA_COAST[(i + 1) % KOREA_COAST.length];
    if (ax > 60 && bx > 60 && az !== bz && (az - z) * (bz - z) <= 0) x = ax + ((bx - ax) * (z - az)) / (bz - az);
  });
  return x;
}
/** Half the sky ribbon's width, and how far the rider may steer off its centre. */
export const RIBBON_HALF = 4.5;
export const CRUISE_DRIFT = 2.4;
/** The sky ribbon runs between these path fractions (out from the island's
 * lip, and back to it). */
export const RIBBON_SPAN = [0.0795, 0.9205] as const;
/** x, z of the route's control points (centripetal Catmull-Rom through them). */
export const CRUISE_PATH: readonly (readonly [number, number])[] = [
  [52, FERRY_LANE_Z],
  [62, FERRY_LANE_Z],
  [70, FERRY_LANE_Z],
  [78, FERRY_LANE_Z],
  [96, 44],
  [124, 58],
  [156, 56],
  [176, 34],
  [172, 6],
  [148, -8],
  [120, 2],
  [104, 22],
  [97, 33],
  [88, 39.6],
  [78, FERRY_LANE_Z],
  [70, FERRY_LANE_Z],
  [62, FERRY_LANE_Z],
  [52, FERRY_LANE_Z],
];
export type Beat = "gate" | "edge" | "city" | "lanterns" | "bridge" | "home";
/** The cruise's beats by path fraction: [beat, from, to]. */
export const CRUISE_BEATS: readonly (readonly [Beat, number, number])[] = [
  ["gate", 0, 0.09],
  ["edge", 0.09, 0.2],
  ["city", 0.2, 0.52],
  ["lanterns", 0.52, 0.74],
  ["bridge", 0.74, 0.88],
  ["home", 0.88, 1],
];
export const beatAt = (s: number) => {
  for (let i = 0; i < CRUISE_BEATS.length; i++) if (s < CRUISE_BEATS[i][2]) return i;
  return CRUISE_BEATS.length - 1;
};

/** The route sampled evenly by arc length: x, z per sample. */
const SAMPLES = 512;
const route = new Float32Array((SAMPLES + 1) * 2);
export const CRUISE_LENGTH = (() => {
  // Centripetal Catmull-Rom (no cusps, no overshoot), finely subdivided,
  // then resampled so equal steps of `s` are equal distances.
  const P = CRUISE_PATH,
    fine: number[] = [],
    at = (i: number) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) {
    const p1 = at(i),
      p2 = at(i + 1);
    // Phantom end points continue the straight first and last legs.
    const p0 = i === 0 ? [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]] : at(i - 1),
      p3 = i === P.length - 2 ? [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]] : at(i + 2);
    const knot = (a: readonly number[], b: readonly number[]) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
    const t1 = knot(p0, p1),
      t2 = t1 + knot(p1, p2),
      t3 = t2 + knot(p2, p3);
    for (let k = 0; k < 48; k++) {
      const t = t1 + ((t2 - t1) * k) / 48;
      for (let c = 0; c < 2; c++) {
        const a1 = (p0[c] * (t1 - t)) / t1 + (p1[c] * t) / t1,
          a2 = (p1[c] * (t2 - t)) / (t2 - t1) + (p2[c] * (t - t1)) / (t2 - t1),
          a3 = (p2[c] * (t3 - t)) / (t3 - t2) + (p3[c] * (t - t2)) / (t3 - t2),
          b1 = (a1 * (t2 - t)) / t2 + (a2 * t) / t2,
          b2 = (a2 * (t3 - t)) / (t3 - t1) + (a3 * (t - t1)) / (t3 - t1);
        fine.push((b1 * (t2 - t)) / (t2 - t1) + (b2 * (t - t1)) / (t2 - t1));
      }
    }
  }
  fine.push(...P[P.length - 1]);
  const n = fine.length / 2,
    along = new Float64Array(n);
  for (let i = 1; i < n; i++)
    along[i] = along[i - 1] + Math.hypot(fine[i * 2] - fine[i * 2 - 2], fine[i * 2 + 1] - fine[i * 2 - 1]);
  const total = along[n - 1];
  for (let k = 0, i = 1; k <= SAMPLES; k++) {
    const d = (total * k) / SAMPLES;
    while (i < n - 1 && along[i] < d) i++;
    const f = (d - along[i - 1]) / Math.max(1e-9, along[i] - along[i - 1]);
    route[k * 2] = fine[i * 2 - 2] + (fine[i * 2] - fine[i * 2 - 2]) * f;
    route[k * 2 + 1] = fine[i * 2 - 1] + (fine[i * 2 + 1] - fine[i * 2 - 1]) * f;
  }
  return total;
})();

/** The route at path fraction `s` (0 leaving → 1 home), `drift` metres to
 * starboard of its centre line. Writes into `out` (no allocation). */
export function cruisePoint(s: number, out: Placed, drift = 0): Placed {
  const f = Math.max(0, Math.min(1, s)) * SAMPLES,
    i = Math.min(SAMPLES - 1, Math.floor(f)),
    k = f - i;
  const a = Math.max(0, i - 1) * 2,
    b = Math.min(SAMPLES, i + 2) * 2;
  // Heading from a wider chord than the position: no sample-to-sample jitter.
  const dx = route[b] - route[a],
    dz = route[b + 1] - route[a + 1];
  out.heading = Math.atan2(dx, dz);
  const l = Math.hypot(dx, dz) || 1;
  out.x = route[i * 2] + (route[i * 2 + 2] - route[i * 2]) * k - (dz / l) * drift;
  out.z = route[i * 2 + 1] + (route[i * 2 + 3] - route[i * 2 + 1]) * k + (dx / l) * drift;
  return out;
}

/** Path fraction after `u` seconds: a gentle start and stop, steady between. */
export function cruiseProgress(u: number) {
  const p = Math.max(0, Math.min(1, u / CRUISE_SECONDS)),
    ramp = 0.12;
  const d = (q: number) => (ramp * (q / ramp) ** 3 * (1 - q / ramp / 2)) / (1 - ramp);
  return p < ramp ? d(p) : p > 1 - ramp ? 1 - d(1 - p) : (p - ramp / 2) / (1 - ramp);
}
/** Steering only counts on the open ribbon (never in the gate). */
export const driftShare = (s: number) => smooth((s - 0.14) / 0.08) * smooth((0.93 - s) / 0.07);

export type CruiseState = FerryState & { s: number };
/** The ferry `u` seconds into the cruise. */
export function cruiseAt(u: number, out: CruiseState, drift = 0): CruiseState {
  out.s = cruiseProgress(u);
  cruisePoint(out.s, out, drift * driftShare(out.s));
  out.boardingLeft = 0;
  // Home through the gate, then the timetable's westward leg to the pier.
  out.backIn = CRUISE_SECONDS - u + (FERRY_HOME - 36);
  return out;
}
/** The hour the sky holds at path fraction `s`, from the hour it left at:
 * dusk falls as the ferry clears the gate and it stays night until the
 * rider steps off. */
export function cruiseHour(s: number, from: number) {
  const d = ((((21 - from) % 24) + 24) % 24),
    arc = d > 12 ? d - 24 : d;
  return (((from + arc * smooth((s - 0.015) / 0.1)) % 24) + 24) % 24;
}

// --- Swan boats -----------------------------------------------------------
/** Pedal swans paddling slow ovals: one in the basin west of the bridge,
 * the rest along the north bank (the ferry keeps to the south). */
export const SWANS = [
  { cx: -3.5, cz: 33, rx: 4.6, rz: 6.5, speed: 0.07, phase: 0, color: "#f4f1e8" },
  { cx: 22, cz: 26.6, rx: 5.4, rz: 2.4, speed: -0.09, phase: 2.1, color: "#f6e6ea" },
  { cx: 37, cz: 28.5, rx: 5, rz: 4, speed: 0.08, phase: 4, color: "#f4f1e8" },
  { cx: 50, cz: 27, rx: 5.2, rz: 2.8, speed: -0.1, phase: 1.2, color: "#fff3cf" },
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
