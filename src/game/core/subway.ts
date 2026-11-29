/**
 * The Line 5 subway under the Korea plaza (scenes/subway): pure layout,
 * floors, collision by state, the timetable and the ride timeline. Room
 * frame (core/room.ts SUBWAY): x across, z along, the street stair at +z.
 *
 *   street stair  z 20.9 -> 15.5  y 6.4 -> 3.2   (the exit mat on the landing above)
 *   concourse     z 15.5 -> 2     y 3.2          (fare gates at z 6)
 *   platform stairs z 2 -> -4     y 3.2 -> 0     (two flights, |x| 2..4.6)
 *   platform      z -4 -> -21.8   y 0            (screen doors at |x| = 5)
 *   train         x 5.15 .. 8.25  floor 0        (east track, level boarding)
 *
 * Nothing here touches the store, three or the DOM.
 */
import type { FloorSolid } from "./houseRooms";

export const LINE_COLOR = "#8a5cb8";

// --- Stations --------------------------------------------------------------
export type StationId = "plaza" | "pier" | "airport";
export const STATION_ORDER: readonly StationId[] = ["plaza", "pier", "airport"];
export type Station = {
  id: StationId;
  ko: string;
  en: string;
  /** Wall accent and tile colours. */
  accent: string;
  tile: string;
  /** Exit number shown in the yellow square. */
  exit: number;
  /** Where the street stair surfaces in the Korea hub, and the heading. */
  surface: readonly [number, number];
  face: number;
};
export const STATIONS: Readonly<Record<StationId, Station>> = {
  plaza: { id: "plaza", ko: "광장", en: "Plaza", accent: LINE_COLOR, tile: "#d9d4cb", exit: 1, surface: [-9.5, 9.9], face: 0 },
  pier: { id: "pier", ko: "한강나루", en: "Hangang Pier", accent: "#3f86c6", tile: "#d3dde3", exit: 2, surface: [16.5, 46.6], face: Math.PI / 2 },
  airport: { id: "airport", ko: "공항", en: "Airport", accent: "#3aa39a", tile: "#d6e6e3", exit: 3, surface: [55.5, 61], face: -Math.PI / 2 },
};
/** The "Go down" spots in the hub (each a stair foot or a totem). */
export const ENTRANCES: readonly { station: StationId; x: number; z: number }[] = [
  { station: "plaza", x: -9.5, z: 9.9 },
  { station: "pier", x: 16.5, z: 46.6 },
  { station: "airport", x: 55.5, z: 61 },
];
export { TOTEMS } from "./subwayTotems";
export const ENTRANCE_REACH = 1.7;
export function entranceNear(x: number, z: number) {
  for (const e of ENTRANCES) if (Math.hypot(x - e.x, z - e.z) < ENTRANCE_REACH) return e;
  return null;
}
/** Stops between two stations along the line. */
export const stopsBetween = (a: StationId, b: StationId) =>
  Math.abs(STATION_ORDER.indexOf(a) - STATION_ORDER.indexOf(b));
/** The other two stations from `here`, nearest first (the default first). */
export function destinations(here: StationId): StationId[] {
  return STATION_ORDER.filter((s) => s !== here).sort((a, b) => stopsBetween(here, a) - stopsBetween(here, b));
}
/** Where the next trip starts (set by the hub's "Go down" before the room). */
export const trip: { from: StationId } = { from: "plaza" };

// --- Layout ----------------------------------------------------------------
export const FLOOR = { street: 6.4, concourse: 3.2, platform: 0 } as const;
export const STREET_STAIR = { x: 1.6, z0: 15.5, z1: 20.9, treads: 18 } as const;
export const PLATFORM_STAIR = { x0: 2, x1: 4.6, z0: -4, z1: 2, treads: 18 } as const;
export const CONCOURSE = { z0: 2, z1: 15.5 } as const;
export const PLATFORM = { half: 5, z0: -21.8, z1: -4 } as const;
export const GATE_Z = 6;
/** Fare gate cabinets (x), the lanes between them and the wide lane last. */
export const GATE_CABINETS = [-6, -4.4, -2.8, -1.2, 0.4, 2, 4] as const;
export const LANES = GATE_CABINETS.slice(0, -1).map((x, i) => ({
  x: (x + GATE_CABINETS[i + 1]) / 2,
  half: (GATE_CABINETS[i + 1] - x) / 2 - 0.15,
}));
export const BOOTH = { x: 5.95, z: GATE_Z, hw: 1.8, hd: 1.0 } as const;
/** The car body (docked): walls, the two cars, door centres. */
export const CAR = { inner: 5.15, outer: 8.25, floor: 0.02 } as const;
export const CARS = [
  { z0: -13.6, z1: -4.4 },
  { z0: -23.2, z1: -14.0 },
] as const;
export const DOOR_HALF = 0.65;
export const DOORS = [-6.7, -11.3, -16.3, -20.9] as const;
/** Bench seats in the car (the player can sit): far wall, facing the doors. */
export const CAR_SEATS = [-5.6, -8.4, -9.4, -12.4, -15.2, -17.8, -18.8].map((z, i) => ({
  id: `car-seat-${i}`,
  x: 7.85,
  z,
  top: 0.46,
  face: -Math.PI / 2,
}));

const RISE_STREET = (FLOOR.street - FLOOR.concourse) / STREET_STAIR.treads;
const RISE_PLATFORM = (FLOOR.concourse - FLOOR.platform) / PLATFORM_STAIR.treads;
const clampi = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
/** Tread run of each flight. */
export const STREET_RUN = (STREET_STAIR.z1 - STREET_STAIR.z0) / STREET_STAIR.treads;
export const PLATFORM_RUN = (PLATFORM_STAIR.z1 - PLATFORM_STAIR.z0) / PLATFORM_STAIR.treads;

/** Floor height at (x, z): treads are flat, each one riser above the last. */
export function floorAt(x: number, z: number) {
  if (z >= STREET_STAIR.z1) return FLOOR.street;
  if (z > STREET_STAIR.z0)
    return FLOOR.concourse + (clampi((z - STREET_STAIR.z0) / STREET_RUN, STREET_STAIR.treads) + 1) * RISE_STREET;
  if (z >= CONCOURSE.z0) return FLOOR.concourse;
  const ax = Math.abs(x);
  if (z > PLATFORM_STAIR.z0 && ax >= PLATFORM_STAIR.x0 - 0.4 && ax <= PLATFORM_STAIR.x1 + 0.4)
    return (clampi((z - PLATFORM_STAIR.z0) / PLATFORM_RUN, PLATFORM_STAIR.treads) + 1) * RISE_PLATFORM;
  return FLOOR.platform;
}

// --- Collision ---------------------------------------------------------------
export type SubwayState = {
  /** Lanes whose flaps are open (by LANES index). */
  open: readonly boolean[];
  /** A train stands at the platform (or the player rides it). */
  train: boolean;
  /** Its doors (and the screen doors) are open. */
  doors: boolean;
};
const box = (x0: number, x1: number, z0: number, z1: number, turn = 0): FloorSolid => ({
  x: (x0 + x1) / 2,
  z: (z0 + z1) / 2,
  hw: Math.abs(x1 - x0) / 2,
  hd: Math.abs(z1 - z0) / 2,
  turn,
});
/** Things on the concourse and platform (also drawn by the scene). */
export const PROPS = {
  vending: [
    { x: -7.75, z: 14.4, kind: "drinks" },
    { x: -7.75, z: 13.3, kind: "snacks" },
  ],
  ticket: { x: -7.75, z: 11.9 },
  lockers: { x: -7.8, z0: 8.4, z1: 10.8 },
  kiosk: { x: 7.75, z0: 11.4, z1: 14.6 },
  columns: [
    [-3.6, 10.8],
    [3.6, 10.8],
    [0, -7.6],
    [0, -14.6],
    [0, -20.4],
  ],
  benches: [
    [4.3, 8.8, "z"],
    [0, -11.1, "z"],
    [0, -17.6, "z"],
  ],
  platformVending: { x: -3.4, z: -21.3 },
  board: { x: -8.4, z: 7.6 },
} as const;

const W = 8.6; // past the room's walls (walkX 7.9)
export function solids(state: SubwayState): FloorSolid[] {
  const out: FloorSolid[] = [];
  // Street stair: granite walls either side, down to the concourse.
  out.push(box(-W, -STREET_STAIR.x - 0.12, STREET_STAIR.z0, 23), box(STREET_STAIR.x + 0.12, W, STREET_STAIR.z0, 23));
  // Concourse furniture.
  for (const v of PROPS.vending) out.push(box(-W, v.x + 0.45, v.z - 0.48, v.z + 0.48));
  out.push(box(-W, PROPS.ticket.x + 0.4, PROPS.ticket.z - 0.42, PROPS.ticket.z + 0.42));
  out.push(box(-W, PROPS.lockers.x + 0.32, PROPS.lockers.z0, PROPS.lockers.z1));
  out.push(box(PROPS.kiosk.x - 0.35, W, PROPS.kiosk.z0, PROPS.kiosk.z1));
  for (const [x, z] of PROPS.columns) out.push(box(x - 0.32, x + 0.32, z - 0.32, z + 0.32));
  for (const [x, z, axis] of PROPS.benches)
    out.push(axis === "z" ? box(x - 0.28, x + 0.28, z - 0.95, z + 0.95) : box(x - 0.95, x + 0.95, z - 0.28, z + 0.28));
  // Gate line: cabinets, the rail to the west wall, the staff booth, flaps.
  for (const x of GATE_CABINETS) out.push(box(x - 0.15, x + 0.15, GATE_Z - 0.8, GATE_Z + 0.8));
  out.push(box(-W, GATE_CABINETS[0], GATE_Z - 0.06, GATE_Z + 0.06));
  out.push(box(BOOTH.x - BOOTH.hw, W, BOOTH.z - BOOTH.hd, BOOTH.z + BOOTH.hd));
  LANES.forEach((lane, i) => {
    if (!state.open[i]) out.push(box(lane.x - lane.half, lane.x + lane.half, GATE_Z - 0.05, GATE_Z + 0.05));
  });
  // The concourse edge over the platform: the escalator core between the
  // flights and the walls outside them, down to the platform.
  out.push(box(-PLATFORM_STAIR.x0, PLATFORM_STAIR.x0, PLATFORM_STAIR.z0 - 0.15, CONCOURSE.z0 + 0.15));
  for (const s of [-1, 1]) out.push(box(s * PLATFORM_STAIR.x1, s * W, PLATFORM_STAIR.z0 - 0.15, CONCOURSE.z0 + 0.15));
  // Platform: the west screen doors (out of service), the east line with its
  // door gaps open only while a train stands with its doors open.
  out.push(box(-W, -PLATFORM.half, -23, PLATFORM_STAIR.z0));
  const gaps = state.train && state.doors;
  let from = PLATFORM_STAIR.z0;
  for (const d of DOORS) {
    if (gaps) {
      out.push(box(PLATFORM.half - 0.05, CAR.inner, d + DOOR_HALF, from));
      from = d - DOOR_HALF;
    }
  }
  out.push(box(PLATFORM.half - 0.05, CAR.inner, -23, from));
  out.push(box(PROPS.platformVending.x - 0.45, PROPS.platformVending.x + 0.45, PROPS.platformVending.z - 0.4, -22));
  if (state.train) {
    // The car's far wall and its seat row, the cab wall, the gangway posts.
    out.push(box(CAR.outer - 0.5, W, -23, CARS[0].z1));
    out.push(box(CAR.inner, W, CARS[0].z1, PLATFORM_STAIR.z0));
    for (const x of [[CAR.inner, 5.95], [7.15, W]] as const) out.push(box(x[0], x[1], CARS[1].z1, CARS[0].z0));
    // Seats along the door side, between the doors.
    for (const [z0, z1] of [[-7.6, -10.4], [-12.2, -13.3], [-14.3, -15.4], [-17.2, -20]] as const)
      out.push(box(CAR.inner, CAR.inner + 0.5, z1, z0));
  }
  return out;
}

/** Inside the car (x past the screen-door line). */
export const aboard = (x: number, z: number) => x > CAR.inner + 0.05 && z < CARS[0].z1 && z > CARS[1].z0;
/** On the platform proper (paid side, floor 0). */
export const onPlatform = (x: number, z: number) => Math.abs(x) < PLATFORM.half && z < PLATFORM.z1 + 0.5;

// --- Timetable ---------------------------------------------------------------
/** One train every CYCLE seconds; phases in seconds from its approach. */
export const CYCLE = 50;
export const T = { approach: 5, opening: 0.8, open: 9, closing: 0.8, depart: 5 } as const;
export const T_OPEN = T.approach;
export const T_OPENED = T.approach + T.opening;
export const T_CLOSE = T_OPENED + T.open;
export const T_CLOSED = T_CLOSE + T.closing;
export const T_GONE = T_CLOSED + T.depart;
/** How far the train runs into and out of the station (m along +z). */
export const APPROACH = 46;
export type TrainNow = {
  /** Offset along z from the docked position (- coming in, + leaving). */
  offset: number;
  /** m/s. */
  speed: number;
  /** 0 closed .. 1 open (train and screen doors together). */
  doors: number;
  /** Seconds until the next arrival (0 while docked). */
  nextIn: number;
  phase: number;
  present: boolean;
};
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeIn = (u: number) => u * u;
const mod = (a: number, n: number) => ((a % n) + n) % n;
export function trainAt(t: number, out: TrainNow = blankTrain()): TrainNow {
  const p = mod(t, CYCLE);
  out.phase = p;
  out.present = p < T_GONE;
  out.doors = 0;
  out.speed = 0;
  out.offset = 0;
  if (p < T.approach) {
    const u = p / T.approach;
    out.offset = -APPROACH * (1 - easeOut(u));
    out.speed = ((2 * APPROACH) / T.approach) * (1 - u);
  } else if (p < T_OPENED) out.doors = (p - T_OPEN) / T.opening;
  else if (p < T_CLOSE) out.doors = 1;
  else if (p < T_CLOSED) out.doors = 1 - (p - T_CLOSE) / T.closing;
  else if (p < T_GONE) {
    const u = (p - T_CLOSED) / T.depart;
    out.offset = APPROACH * easeIn(u);
    out.speed = ((2 * APPROACH) / T.depart) * u;
  } else out.offset = APPROACH * 3;
  out.nextIn = p < T_GONE ? (p < T.approach ? T.approach - p : 0) : CYCLE - p + T.approach;
  return out;
}
export const blankTrain = (): TrainNow => ({ offset: 0, speed: 0, doors: 0, nextIn: 0, phase: 0, present: false });
/** Stepping onto the platform: a train more than 12 s off is pulled in to
 * 8 s (never later than it would have come). Returns the new clock shift. */
export function pullIn(t: number, shift: number) {
  const p = mod(t + shift, CYCLE);
  if (p < T_GONE) return shift;
  const next = CYCLE - p + T.approach;
  return next > 12 ? shift + (next - 8) : shift;
}

// --- Ride --------------------------------------------------------------------
/** Seconds for a ride of 1 or 2 stops. */
export const rideSeconds = (stops: number) => (stops > 1 ? 24 : 16);
/** Track length run per ride (m). */
export const rideLength = (stops: number) => (stops > 1 ? 380 : 240);
/** How far the station is drawn either side before it is parked. */
export const STATION_REACH = 70;
export type RideNow = {
  /** Distance run so far (m) and speed (m/s). */
  run: number;
  speed: number;
  /** Station group offset along z, or null when out of sight (tunnel). */
  station: number | null;
  /** Which station is drawn: 0 origin, 1 passing (2 stops), 2 destination. */
  which: 0 | 1 | 2;
  done: boolean;
};
/** The ride at u in [0, 1]: a raised-cosine speed profile (gentle start,
 * gentle stop); the train stands still, the world runs past along -z. */
export function rideAt(u: number, stops: number, out: RideNow = { run: 0, speed: 0, station: 0, which: 0, done: false }): RideNow {
  const k = Math.max(0, Math.min(1, u));
  const L = rideLength(stops),
    S = rideSeconds(stops);
  out.run = L * (k - Math.sin(2 * Math.PI * k) / (2 * Math.PI));
  out.speed = (L / S) * (1 - Math.cos(2 * Math.PI * k));
  out.done = k >= 1;
  out.station = null;
  out.which = 0;
  if (out.run < STATION_REACH) out.station = 0 - out.run;
  else if (L - out.run < STATION_REACH) {
    out.station = L - out.run;
    out.which = 2;
  } else if (stops > 1 && Math.abs(L / 2 - out.run) < STATION_REACH) {
    out.station = L / 2 - out.run;
    out.which = 1;
  }
  if (out.done) out.station = 0;
  return out;
}

// --- Commuters ---------------------------------------------------------------
export type Waypoint = readonly [number, number];
/** The concourse loop (unpaid side). */
export const CONCOURSE_LOOP: readonly Waypoint[] = [
  [-5.6, 14.8],
  [-2.2, 12.6],
  [-5.4, 8.4],
  [-1, 7.4],
  [4.6, 9.6],
  [4.2, 14.6],
  [1.6, 15.2],
];
/** Down the west flight to the platform, then to a door mark. */
export const STAIR_DOWN: readonly Waypoint[] = [
  [-3.3, 4.6],
  [-3.3, 1.8],
  [-3.3, -4.4],
  [-1.6, -6.0],
  [4.2, -11.3],
];
/** Door marks on the platform (in front of each door). */
export const DOOR_MARKS: readonly Waypoint[] = DOORS.map((z) => [4.25, z + 0.9]);
