import { Box, Cylinder } from "../../world/Models";
import {
  BOOTH,
  CAR,
  CARS,
  CONCOURSE,
  DOORS,
  DOOR_HALF,
  FLOOR,
  GATE_CABINETS,
  GATE_Z,
  LINE_COLOR,
  PLATFORM,
  PLATFORM_RUN,
  PLATFORM_STAIR,
  PROPS,
  STREET_RUN,
  STREET_STAIR,
} from "../../core/subway";
import type { FreeQuad, Quad } from "./subwayQuads";

/**
 * The station and the train body as plain sculpted boxes, for the room's
 * StaticBatch (a handful of draws). Cut-away rules: the back (-x) and far
 * (-z) walls stand full height; nothing on the near (+x, +z) edges rises
 * more than ~1.2 m above its floor except glass and slim posts.
 */
type V3 = [number, number, number];
const C = {
  cut: "#4a4640",
  concrete: "#b9b3a7",
  granite: "#d4cfc5",
  tread: "#c9c4b9",
  nosing: "#5e5b55",
  wall: "#e7e3db",
  metal: "#b7bdc3",
  steel: "#8f969d",
  dark: "#2b2d31",
  rail: "#9a9ca0",
  sleeper: "#5b534b",
  trench: "#3a3a3c",
  cabinet: "#c9ced4",
  cap: "#3b4047",
  wood: "#a88559",
  silver: "#cfd4d8",
  floorCar: "#9ea5ac",
  seat: "#4157a0",
};
const b = (p: V3, s: V3, c: string, r?: V3, low = false) => ({ p, s, c, r, low });
/** Track parts that run under the concourse but belong to the platform level. */
const t = (p: V3, s: V3, c: string) => b(p, s, c, undefined, true);
type Part = ReturnType<typeof b>;
/** The east track's centre (under the car) and half its gauge. */
const TRACK_X = (CAR.inner + CAR.outer) / 2;
const RAIL_HALF = 0.75;
const RISE_S = (FLOOR.street - FLOOR.concourse) / STREET_STAIR.treads;
const RISE_P = (FLOOR.concourse - FLOOR.platform) / PLATFORM_STAIR.treads;
const sloped = (x: number, w: number, z0: number, y0: number, z1: number, y1: number, h: number, c: string): Part => {
  const len = Math.hypot(z1 - z0, y1 - y0);
  const a = Math.atan2(y1 - y0, z1 - z0);
  return b([x, (y0 + y1) / 2 + h / 2, (z0 + z1) / 2], [w, h, len], c, [-a, 0, 0]);
};

export function stationParts(): Part[] {
  const out: Part[] = [];
  const add = (...p: Part[]) => out.push(...p);
  const SZ = STREET_STAIR;
  const PS = PLATFORM_STAIR;
  // --- Concourse: an earth block with a granite floor on top.
  add(b([-1.775, 1.55, (CONCOURSE.z0 + CONCOURSE.z1) / 2], [13.45, 3.1, CONCOURSE.z1 - CONCOURSE.z0], C.concrete));
  add(b([-1.775, 3.15, (CONCOURSE.z0 + CONCOURSE.z1) / 2], [13.45, 0.1, CONCOURSE.z1 - CONCOURSE.z0], C.granite));
  // Back wall (full height) and the near knee walls.
  add(b([-8.4, 4.9, 8.75], [0.2, 3.4, 13.5], C.wall));
  add(b([5.05, 3.7, 8.75], [0.2, 1.0, 13.5], C.concrete));
  add(b([5.05, 4.23, 8.75], [0.26, 0.06, 13.6], C.steel));
  for (const [x0, x1] of [[-8.5, -1.95], [1.95, 5.15]] as const) add(b([(x0 + x1) / 2, 3.65, 15.45], [x1 - x0, 0.9, 0.2], C.concrete));
  // The concourse's far edge over the platform: glass balustrades on posts.
  for (const [x0, x1] of [[-8.3, -PS.x1], [-PS.x0, PS.x0], [PS.x1, 4.95]] as const) {
    add(b([(x0 + x1) / 2, 4.28, 2.05], [x1 - x0, 0.06, 0.08], C.steel));
    for (let x = x0; x <= x1 + 0.01; x += Math.max(0.6, (x1 - x0) / Math.ceil((x1 - x0) / 1.4))) add(b([x, 3.75, 2.05], [0.06, 1.05, 0.06], C.steel));
  }
  // --- Street stair: free-standing flight up to the street landing.
  add(b([0, 1.6, (SZ.z0 + 23) / 2], [3.9, 3.2, 23 - SZ.z0], C.cut));
  for (let k = 0; k < SZ.treads; k++) {
    const z0 = SZ.z0 + k * STREET_RUN,
      top = FLOOR.concourse + (k + 1) * RISE_S;
    add(b([0, (FLOOR.concourse + top) / 2, z0 + STREET_RUN / 2], [3.4, top - FLOOR.concourse, STREET_RUN], C.tread));
    add(b([0, top + 0.004, z0 + 0.04], [3.3, 0.012, 0.06], C.nosing));
  }
  add(b([0, (FLOOR.concourse + FLOOR.street) / 2, (SZ.z1 + 23) / 2], [3.4, FLOOR.street - FLOOR.concourse, 23 - SZ.z1], C.tread));
  for (const s of [-1, 1]) {
    // Granite side walls follow the flight; a steel handrail on top.
    add(sloped(s * 1.8, 0.24, SZ.z0, FLOOR.concourse, SZ.z1, FLOOR.street, 1.0, C.granite));
    add(b([s * 1.8, FLOOR.street + 0.5, (SZ.z1 + 23) / 2], [0.24, 1.0, 23 - SZ.z1], C.granite));
    add(sloped(s * 1.62, 0.06, SZ.z0, FLOOR.concourse + 0.9, SZ.z1, FLOOR.street + 0.9, 0.06, C.steel));
  }
  // The street: a paved landing with the entrance's posts and sign mast.
  add(b([0, FLOOR.street - 0.04, 22.4], [3.9, 0.1, 1.4], "#a7a39b"));
  add(b([-1.65, FLOOR.street + 1.15, 22.6], [0.09, 2.3, 0.09], "#59606a"));
  add(b([-1.65, FLOOR.street + 2.45, 22.62], [1.05, 0.42, 0.1], "#23314f"));
  // --- Gate line.
  for (const x of GATE_CABINETS) {
    add(b([x, FLOOR.concourse + 0.5, GATE_Z], [0.3, 1.0, 1.6], C.cabinet));
    add(b([x, FLOOR.concourse + 1.02, GATE_Z], [0.32, 0.05, 1.62], C.cap));
  }
  add(b([(-8.3 + GATE_CABINETS[0]) / 2, FLOOR.concourse + 0.48, GATE_Z], [GATE_CABINETS[0] + 8.3 - 0.16, 0.96, 0.08], C.steel));
  // Staff booth: solid to the sill, glass above, roof.
  const bx0 = BOOTH.x - BOOTH.hw,
    bx1 = 4.95;
  add(b([(bx0 + bx1) / 2, FLOOR.concourse + 0.55, BOOTH.z], [bx1 - bx0, 1.1, BOOTH.hd * 2], "#8e9aa6"));
  add(b([(bx0 + bx1) / 2, FLOOR.concourse + 2.35, BOOTH.z], [bx1 - bx0 + 0.1, 0.12, BOOTH.hd * 2 + 0.1], "#5d6873"));
  for (const [x, z] of [[bx0, BOOTH.z - BOOTH.hd], [bx0, BOOTH.z + BOOTH.hd], [bx1, BOOTH.z - BOOTH.hd], [bx1, BOOTH.z + BOOTH.hd]] as const)
    add(b([x, FLOOR.concourse + 1.7, z], [0.07, 1.2, 0.07], "#5d6873"));
  // --- Concourse furniture (fronts painted as quads).
  for (const v of PROPS.vending) add(b([-8.05, FLOOR.concourse + 1.0, v.z], [0.8, 2.0, 0.95], v.kind === "drinks" ? "#b43a32" : "#346db3"));
  add(b([-8.05, FLOOR.concourse + 0.9, PROPS.ticket.z], [0.7, 1.8, 0.84], "#c8ccd2"));
  add(b([-8.15, FLOOR.concourse + 0.92, (PROPS.lockers.z0 + PROPS.lockers.z1) / 2], [0.5, 1.84, PROPS.lockers.z1 - PROPS.lockers.z0], "#8d9aa6"));
  // The mini mart island (low) with its flower shutter facing the tracks.
  add(b([4.2, FLOOR.concourse + 0.55, (PROPS.kiosk.z0 + PROPS.kiosk.z1) / 2], [1.2, 1.1, PROPS.kiosk.z1 - PROPS.kiosk.z0], "#2e7d4f"));
  add(b([4.2, FLOOR.concourse + 1.13, (PROPS.kiosk.z0 + PROPS.kiosk.z1) / 2], [1.3, 0.06, PROPS.kiosk.z1 - PROPS.kiosk.z0 + 0.1], "#e8e2d4"));
  for (const [x, z] of PROPS.columns) {
    const top = z > 0 ? 6.6 : 4.8,
      base = z > 0 ? FLOOR.concourse : 0;
    add(b([x, (base + top) / 2, z], [z > 0 ? 0.8 : 0.62, top - base, z > 0 ? 0.8 : 0.62], C.wall));
  }
  for (const [x, z, , ] of PROPS.benches) {
    const y = z > 0 ? FLOOR.concourse : 0;
    add(b([x, y + 0.42, z], [0.5, 0.07, 1.9], C.wood), b([x, y + 0.2, z - 0.7], [0.4, 0.4, 0.08], C.steel), b([x, y + 0.2, z + 0.7], [0.4, 0.4, 0.08], C.steel));
    if (z < 0) add(b([x, y + 0.75, z], [0.06, 0.6, 1.9], C.wood));
  }
  // Hanging "Platform" signs over each flight, on a slim gantry.
  add(b([0, 6.05, 2.6], [9.6, 0.08, 0.08], C.steel));
  for (const x of [-4.8, 4.8]) add(b([x, 4.6, 2.6], [0.07, 2.9, 0.07], C.steel));
  // --- Platform stairs (two flights) and the escalator core between them.
  for (const s of [-1, 1]) {
    const xc = s * (PS.x0 + PS.x1) / 2,
      w = PS.x1 - PS.x0;
    for (let k = 0; k < PS.treads; k++) {
      const z0 = PS.z0 + k * PLATFORM_RUN,
        top = (k + 1) * RISE_P;
      add(b([xc, top / 2, z0 + PLATFORM_RUN / 2], [w, top, PLATFORM_RUN], C.tread));
      add(b([xc, top + 0.004, z0 + 0.04], [w - 0.1, 0.012, 0.06], C.nosing));
    }
    for (const x of [PS.x0, PS.x1]) {
      add(sloped(s * x, 0.12, PS.z0, 0, PS.z1, FLOOR.concourse, 1.0, C.granite));
      add(sloped(s * x, 0.05, PS.z0, 0.95, PS.z1, FLOOR.concourse + 0.95, 0.05, C.steel));
    }
    // Solid walls outside the flights, down to the platform.
    add(b([s * (PS.x1 + 5.05) / 2, FLOOR.concourse / 2, (PS.z0 + PS.z1) / 2], [5.05 - PS.x1, FLOOR.concourse, PS.z1 - PS.z0], C.concrete));
  }
  add(sloped(0, 3.9, PS.z0, -0.2, PS.z1, FLOOR.concourse - 0.2, 0.2, C.dark));
  for (const x of [-1.85, 0, 1.85]) add(sloped(x, 0.16, PS.z0, 0.1, PS.z1, FLOOR.concourse + 0.1, 0.95, x ? C.granite : C.steel));
  // --- Platform: deck, edges, the west (out of service) track.
  // (The deck stops 0.1 under the granite: coplanar tops flickered.)
  add(b([0, -0.7, (PLATFORM.z0 + PLATFORM.z1) / 2 - 0.6], [10, 1.2, PLATFORM.z1 - PLATFORM.z0 + 2.4], C.concrete));
  add(b([0, -0.05, (PLATFORM.z0 + PLATFORM.z1) / 2 - 0.6], [10, 0.1, PLATFORM.z1 - PLATFORM.z0 + 2.4], C.granite));
  // Both tracks run unbroken from the far tunnel mouth on under the
  // concourse (the east one to the room's end): trench, sleepers, running
  // rails and the third rail, centred under the train.
  for (const s of [-1, 1]) {
    const xc = s < 0 ? -6.75 : TRACK_X;
    const z1 = s < 0 ? 2.2 : 23,
      z0 = -26,
      zc = (z0 + z1) / 2,
      len = z1 - z0;
    // Wall to wall: from under the platform deck to the cut wall / track wall.
    add(t([s < 0 ? -6.8 : 6.8, -1.35, zc], [3.8, 0.1, len], C.trench));
    for (const dx of [-RAIL_HALF, RAIL_HALF]) add(t([xc + dx, -1.18, zc], [0.08, 0.14, len], C.rail));
    add(t([xc + s * 1.12, -1.2, zc], [0.1, 0.1, len], "#6f6a5a"));
    for (let z = z1 - 0.4; z > z0; z -= 0.8) add(t([xc, -1.27, z], [2.3, 0.08, 0.22], C.sleeper));
  }
  // The track wall behind the west track (posters and names painted on it).
  add(b([-8.6, 1.9, -10.6], [0.2, 6.6, 25.2], C.wall));
  // The near cut wall of the east trench (low).
  add(t([8.6, -0.7, -1.5], [0.2, 1.4, 49], C.cut));
  // The ground beside the east trench, cut level with the platform, so
  // nothing next to the train looks into the void.
  add(t([12.6, -0.75, -1.5], [7.8, 1.5, 49], C.cut));
  // End wall with the tunnel mouth of the west track.
  add(b([-1.75, 1.9, -23.3], [13.7, 6.6, 0.4], C.wall));
  add(b([PROPS.platformVending.x, 1.0, PROPS.platformVending.z - 0.1], [0.9, 2.0, 0.8], "#346db3"));
  // Screen-door lines: posts, the purple header, the sill.
  for (const s of [-1, 1]) {
    const x = s * PLATFORM.half;
    add(b([x, 2.45, -13], [0.16, 0.42, 18.2], C.silver));
    add(b([x + s * 0.09, 2.45, -13], [0.02, 0.14, 18.2], LINE_COLOR));
    add(b([x, 0.03, -13], [0.18, 0.06, 18.2], C.steel));
    const posts: number[] = [-4.1, -21.9];
    if (s > 0) for (const d of DOORS) posts.push(d + DOOR_HALF + 0.06, d - DOOR_HALF - 0.06);
    for (let z = -5.4; z > -21.8; z -= 2.3) if (s < 0 || DOORS.every((d) => Math.abs(z - d) > DOOR_HALF + 0.4)) posts.push(z);
    for (const z of posts) add(b([x, 1.12, z], [0.12, 2.24, 0.1], C.silver));
  }
  return out;
}

/** The train body, docked frame. */
export function trainParts(): Part[] {
  const out: Part[] = [];
  const add = (...p: Part[]) => out.push(...p);
  const xi = CAR.inner,
    xo = CAR.outer,
    xm = (xi + xo) / 2,
    w = xo - xi;
  CARS.forEach(({ z0, z1 }, car) => {
    const zc = (z0 + z1) / 2,
      len = z1 - z0;
    // Floor and seat bases stop short of the faces they meet (coplanar
    // faces flickered at the cab front and the bench ends).
    add(b([xm, -0.06, zc], [w - 0.02, 0.16, len - 0.04], C.floorCar));
    add(b([xm, -0.55, zc], [w - 0.3, 0.8, len - 0.6], C.dark));
    // Bogies on the rails: a frame and two axles of wheels on each.
    for (const zz of [z0 + 1.6, z1 - 1.6]) {
      add(b([TRACK_X, -0.72, zz], [RAIL_HALF * 2 + 0.3, 0.22, 2.0], "#1c1d20"));
      for (const dz of [-0.65, 0.65]) for (const dx of [-RAIL_HALF, RAIL_HALF]) add(b([TRACK_X + dx, -0.8, zz + dz], [0.12, 0.66, 0.66], "#2a2a2c"));
    }
    // Far (near-the-camera) wall: cut low; purple band outside.
    add(b([xo - 0.05, 0.56, zc], [0.1, 1.08, len], C.silver));
    add(b([xo + 0.005, 0.72, zc], [0.02, 0.12, len - 0.2], LINE_COLOR));
    add(b([xo - 0.05, 1.12, zc], [0.16, 0.05, len - 0.04], C.metal));
    // Door-side wall: lower panel, pillars, upper panel, between the doors.
    const doors = DOORS.filter((d) => d < z1 && d > z0);
    const spans: [number, number][] = [];
    let from = z1;
    for (const d of doors) {
      spans.push([d + DOOR_HALF, from]);
      from = d - DOOR_HALF;
    }
    spans.push([z0, from]);
    for (const [a, c] of spans) {
      const m = (a + c) / 2,
        l = c - a;
      add(b([xi + 0.05, 0.5, m], [0.1, 0.96, l], C.silver));
      add(b([xi + 0.05, 2.28, m], [0.1, 0.36, l], C.silver));
      add(b([xi - 0.005, 0.78, m], [0.02, 0.12, l], LINE_COLOR));
      for (const z of [a + 0.06, c - 0.06]) add(b([xi + 0.05, 1.47, z], [0.1, 1.0, 0.12], C.silver));
      // Seats between the doors (the player's), with backs.
      if (l > 1.6) {
        add(b([xi + 0.32, 0.24, m], [0.42, 0.44, l - 0.56], C.steel));
        add(b([xi + 0.32, 0.47, m], [0.46, 0.06, l - 0.5], C.seat));
        add(b([xi + 0.15, 0.72, m], [0.07, 0.5, l - 0.5], C.seat));
      }
    }
    // Over each door a header (the strip map is painted on it).
    for (const d of doors) add(b([xi + 0.05, 2.28, d], [0.1, 0.36, DOOR_HALF * 2], C.metal));
    // Roof line, above the screen-door header seen from the camera (a lower
    // top let the header and its lamps read as the car's own moving top on a ride).
    add(b([xi + 0.05, 2.77, zc], [0.1, 0.62, len], C.silver));
    add(b([xi + 0.2, 3.1, zc], [0.4, 0.06, len - 0.04], C.metal));
    // Long bench on the far side, poles and grab rails.
    add(b([xo - 0.32, 0.24, zc], [0.42, 0.44, len - 1.26], C.steel));
    add(b([xo - 0.32, 0.47, zc], [0.46, 0.06, len - 1.2], C.seat));
    add(b([xo - 0.15, 0.78, zc], [0.07, 0.56, len - 1.2], C.seat));
    for (const x of [xi + 0.62, xo - 0.62]) {
      add(b([x, 2.0, zc], [0.04, 0.04, len - 0.4], C.metal));
      for (let z = z0 + 0.6; z < z1 - 0.3; z += (len - 1.2) / 3) add(b([x, 1.0, z], [0.045, 2.0, 0.045], C.metal));
    }
    // Ends: the cab at the front of car 1, end walls with gangway openings.
    if (car === 0) {
      add(b([xm, 0.5, z1 - 0.08], [w, 1.36, 0.16], C.silver));
      add(b([xm, 2.7, z1 - 0.08], [w, 0.76, 0.16], C.silver));
      add(b([xm, -0.55, z1 + 0.15], [w - 0.2, 0.7, 0.3], C.dark));
    } else add(b([xm, 1.54, z0 + 0.08], [w, 3.08, 0.16], C.silver));
    for (const z of car === 0 ? [z0 + 0.08] : [z1 - 0.08]) {
      for (const [a, c] of [[xi, 5.95], [7.15, xo]] as const) add(b([(a + c) / 2, 1.54, z], [c - a, 3.08, 0.16], C.silver));
      add(b([6.55, 2.74, z], [1.2, 0.68, 0.16], C.silver));
    }
  });
  // The gangway floor between the cars.
  add(b([6.55, 0.0, (CARS[0].z0 + CARS[1].z1) / 2], [1.2, 0.06, CARS[0].z0 - CARS[1].z1], C.floorCar));
  return out;
}

/** Painted quads in the station frame: sheet A (fixed art) and B (dress). */
export function stationQuadsA(): (Quad | FreeQuad)[] {
  const q: (Quad | FreeQuad)[] = [];
  const cy = FLOOR.concourse;
  // Machine fronts, lockers, the mini mart, the flower shutter.
  q.push({ cell: "drinks", p: [-7.64, cy + 1.0, PROPS.vending[0].z], w: 0.9, h: 1.5, face: "+x" });
  q.push({ cell: "snacks", p: [-7.64, cy + 1.0, PROPS.vending[1].z], w: 0.9, h: 1.5, face: "+x" });
  q.push({ cell: "ticket", p: [-7.69, cy + 0.95, PROPS.ticket.z], w: 0.76, h: 1.37, face: "+x" });
  q.push({ cell: "lockers", p: [-7.89, cy + 0.92, (PROPS.lockers.z0 + PROPS.lockers.z1) / 2], w: 2.4, h: 1.8, face: "+x" });
  q.push({ cell: "counter", p: [4.2, cy + 0.7, PROPS.kiosk.z1 + 0.01], w: 1.2, h: 0.38, face: "+z" });
  q.push({ cell: "kiosk", p: [4.81, cy + 0.55, (PROPS.kiosk.z0 + PROPS.kiosk.z1) / 2], w: 2.6, h: 1.0, face: "+x", sub: [0, 0.2, 1, 1] });
  // Platform signs on the gantry over each flight.
  for (const s of [-1, 1]) q.push({ cell: "platformSign", p: [s * 3.3, 5.75, 2.65], w: 2.1, h: 0.4, face: "+z" });
  // Clock, posters (columns and the track wall), the safety poster at the gates.
  q.push({ cell: "clock", p: [-8.27, cy + 2.75, 7.9], w: 0.55, h: 0.55, face: "+x" });
  q.push({ cell: "poster0", p: [-3.19, cy + 1.5, 10.8], w: 0.66, h: 0.94, face: "+x" });
  q.push({ cell: "poster1", p: [3.41, cy + 1.5, 10.8], w: 0.66, h: 0.94, face: "+x" });
  q.push({ cell: "poster3", p: [-8.27, cy + 1.25, 11.15], w: 0.56, h: 0.8, face: "+x" });
  ["poster2", "poster4", "poster0", "poster1"].forEach((cell, i) =>
    q.push({ cell, p: [-8.47, 1.7, -6.6 - i * 4.5], w: 1.2, h: 1.7, face: "+x" }),
  );
  // Tactile strips: stair tops and feet, the platform edge, the gates.
  const strip = (x: number, z: number, w: number, d: number, y: number) =>
    q.push({ cell: "tactile", p: [x, y + 0.012, z], w, h: d, face: "+y" });
  strip(0, STREET_STAIR.z0 - 0.35, 3.2, 0.3, cy);
  strip(0, STREET_STAIR.z1 + 0.3, 3.2, 0.3, FLOOR.street);
  for (const s of [-1, 1]) {
    const xc = s * (PLATFORM_STAIR.x0 + PLATFORM_STAIR.x1) / 2;
    strip(xc, PLATFORM_STAIR.z1 + 0.3, 2.4, 0.3, cy);
    strip(xc, PLATFORM_STAIR.z0 - 0.35, 2.4, 0.3, 0);
    strip(s * 4.45, -13, 0.3, 17.6, 0);
  }
  // Door marks on the platform in front of each door, numbers on the header.
  DOORS.forEach((d, i) => {
    q.push({ cell: "mark", p: [3.9, 0.013, d], w: 1.3, h: 0.66, face: "+y" });
    q.push({ cell: `door${i + 1}`, p: [PLATFORM.half + 0.12, 2.45, d + 1.1], w: 0.4, h: 0.2, face: "+x" });
  });
  // Out of service on the west line; fire cabinet and mirror on the end wall.
  for (let z = -6; z > -21; z -= 4.6) q.push({ cell: "oos", p: [-PLATFORM.half + 0.09, 1.6, z], w: 1.5, h: 0.25, face: "+x" });
  q.push({ cell: "fire", p: [-6.2, 1.1, -23.07], w: 0.6, h: 1.0, face: "+z" });
  q.push({ cell: "mirror", p: [1.6, 1.35, -23.07], w: 0.8, h: 1.33, face: "+z" });
  q.push({ cell: "snacks", p: [PROPS.platformVending.x, 1.0, PROPS.platformVending.z + 0.31], w: 0.9, h: 1.5, face: "+z" });
  q.push({ cell: "mouth", p: [-6.75, 0.8, -23.07], w: 3.4, h: 4.2, face: "+z" });
  // Light coves along the back walls.
  q.push({ cell: "white", p: [-8.27, cy + 3.25, 8.75], w: 13.3, h: 0.12, face: "+x" });
  q.push({ cell: "white", p: [-8.47, 5.0, -13.5], w: 19.2, h: 0.14, face: "+x" });
  q.push({ cell: "warm", p: [0, FLOOR.street + 0.02, 22.2], w: 3.4, h: 1.6, face: "+y" });
  // The entrance sign mast on the street.
  q.push({ cell: "roundel", p: [-1.65, FLOOR.street + 2.45, 22.68], w: 0.34, h: 0.34, face: "+z" });
  return q;
}
export function stationQuadsB(): Quad[] {
  const q: Quad[] = [];
  const cy = FLOOR.concourse;
  // Wall tiles with the accent band, behind everything on the back walls.
  // Tiles butt edge to edge (no overlapping quads); everything painted on a
  // wall sits 2 cm in front of them.
  for (let i = 0; i < 4; i++) q.push({ cell: "tiles", p: [-8.29, cy + 1.7, 2 + 3.375 * (i + 0.5)], w: 3.375, h: 3.4, face: "+x" });
  for (let i = 0; i < 6; i++) q.push({ cell: "tiles", p: [-8.49, 3.4, -3.9 - 3.2 * (i + 0.5)], w: 3.2, h: 3.2, face: "+x" });
  q.push({ cell: "tiles", p: [-3.5, 3.6, -23.09], w: 3.2, h: 3.2, face: "+z" });
  q.push({ cell: "tiles", p: [2.4, 3.6, -23.09], w: 3.2, h: 3.2, face: "+z" });
  q.push({ cell: "nameWall", p: [-8.265, cy + 2.6, 12.6], w: 4.0, h: 1.0, face: "+x" });
  q.push({ cell: "board", p: [-8.27, cy + 1.45, 7.15], w: 1.35, h: 0.9, face: "+x" });
  // Column plates, the exit sign over the gates, the track wall names.
  for (const [x, z] of PROPS.columns) {
    const top = z > 0 ? cy + 2.3 : 2.3;
    const half = z > 0 ? 0.41 : 0.32;
    q.push({ cell: z > 0 ? "exitSign" : "plate", p: [x, top, z + half], w: z > 0 ? 0.78 : 0.96, h: z > 0 ? 0.2 : 0.36, face: "+z" });
    if (z < 0) q.push({ cell: "plate", p: [x + half, top, z], w: 0.96, h: 0.36, face: "+x" });
  }
  for (const z of [-8.8, -17.8]) q.push({ cell: "trackName", p: [-8.47, 3.2, z], w: 3.0, h: 1.0, face: "+x" });
  q.push({ cell: "exitSign", p: [0, 5.75, 2.65], w: 1.5, h: 0.38, face: "+z" });
  // The accent band along both screen-door headers.
  for (const s of [-1, 1]) q.push({ cell: "band", p: [s * PLATFORM.half + 0.09, 2.62, -13], w: 18.2, h: 0.05, face: "+x" });
  return q;
}
/** Glass in the station frame: screen-door fixed panes, the booth, balustrades. */
export function stationGlass(): Quad[] {
  const q: Quad[] = [];
  for (const s of [-1, 1]) {
    const x = s * PLATFORM.half;
    const edges = [-4.1, ...(s > 0 ? DOORS.flatMap((d) => [d + DOOR_HALF, d - DOOR_HALF]) : []), -21.9];
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i],
        c = edges[i + 1];
      q.push({ cell: "glass", p: [x, 1.15, (a + c) / 2], w: Math.abs(a - c), h: 2.1, face: "+x" });
    }
  }
  const bx0 = BOOTH.x - BOOTH.hw;
  q.push({ cell: "glass", p: [bx0, FLOOR.concourse + 1.7, BOOTH.z], w: BOOTH.hd * 2, h: 1.2, face: "-x" });
  q.push({ cell: "glass", p: [(bx0 + 4.95) / 2, FLOOR.concourse + 1.7, BOOTH.z + BOOTH.hd], w: 4.95 - bx0, h: 1.2, face: "+z" });
  q.push({ cell: "glass", p: [(-8.3 + GATE_CABINETS[0]) / 2, FLOOR.concourse + 0.5, GATE_Z + 0.05], w: GATE_CABINETS[0] + 8.3, h: 0.9, face: "+z" });
  for (const [x0, x1] of [[-8.3, -PLATFORM_STAIR.x1], [-PLATFORM_STAIR.x0, PLATFORM_STAIR.x0], [PLATFORM_STAIR.x1, 4.95]] as const)
    q.push({ cell: "glass", p: [(x0 + x1) / 2, FLOOR.concourse + 0.75, 2.05], w: x1 - x0, h: 1.0, face: "+z" });
  return q;
}
/** Train quads (docked frame): ads, the cab face, light strips; glass. */
export function trainQuadsA(): Quad[] {
  const q: Quad[] = [];
  const xi = CAR.inner + 0.11;
  q.push({ cell: "cab", p: [(CAR.inner + CAR.outer) / 2, 0.4, CARS[0].z1 + 0.01], w: CAR.outer - CAR.inner, h: 2.3, face: "+z", sub: [0, 0, 1, 1] });
  const ads = ["ad0", "ad1", "ad2"];
  let k = 0;
  for (const [a, c] of [[-7.4, -10.6], [-12.0, -13.5], [-14.1, -15.6], [-17.0, -20.2]] as const) {
    const n = Math.max(1, Math.floor((c - a) / -1.5));
    for (let i = 0; i < n; i++) q.push({ cell: ads[k++ % 3], p: [xi, 2.28, a + ((c - a) * (i + 0.5)) / n], w: 0.9, h: 0.3, face: "+x" });
  }
  for (const { z0, z1 } of CARS) q.push({ cell: "white", p: [xi + 0.02, 2.48, (z0 + z1) / 2], w: z1 - z0 - 0.4, h: 0.05, face: "+x" });
  return q;
}
export function trainGlass(): Quad[] {
  const q: Quad[] = [];
  for (const { z0, z1 } of CARS) {
    const doors = DOORS.filter((d) => d < z1 && d > z0);
    let from = z1;
    const spans: [number, number][] = [];
    for (const d of doors) {
      spans.push([d + DOOR_HALF, from]);
      from = d - DOOR_HALF;
    }
    spans.push([z0, from]);
    for (const [a, c] of spans) q.push({ cell: "glass", p: [CAR.inner + 0.05, 1.47, (a + c) / 2], w: c - a - 0.2, h: 1.0, face: "+x" });
  }
  // The cab's windscreen.
  q.push({ cell: "glass", p: [(CAR.inner + CAR.outer) / 2, 1.75, CARS[0].z1 - 0.02], w: CAR.outer - CAR.inner, h: 1.1, face: "+z" });
  return q;
}
export const partBoxes = (parts: Part[]) =>
  parts.map((x, i) => <Box key={i} p={x.p} s={x.s} c={x.c} r={x.r} sharp={Math.min(...x.s) < 0.2} />);
export { Cylinder };
