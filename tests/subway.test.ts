import { afterEach, describe, expect, it } from "vitest";
import {
  CAR,
  CYCLE,
  DOORS,
  ENTRANCES,
  LANES,
  PLATFORM,
  STATIONS,
  STREET_STAIR,
  T_CLOSED,
  T_OPEN,
  T_OPENED,
  aboard,
  destinations,
  floorAt,
  pullIn,
  rideAt,
  rideSeconds,
  solids,
  stopsBetween,
  trainAt,
  type SubwayState,
} from "../src/game/core/subway";
import { inFurniture, moveInterior, setRoomSolids } from "../src/game/core/houseRooms";
import { roomFor } from "../src/game/core/room";
import { isInterior, canWalk } from "../src/game/core/world";
import { belongsToWorld } from "../src/game/core/worlds";
import { FERRY_BOARD } from "../src/game/core/hanRiver";
import { AIRPORT_GATE } from "../src/game/core/journey";
import { STAMPS } from "../src/game/core/passport";

const room = roomFor("subway");
const closed = LANES.map(() => false);
const allOpen = LANES.map(() => true);
const state = (open: readonly boolean[], train = false, doors = false): SubwayState => ({ open, train, doors });

/** Flood fill at 0.25 m from the spawn using the Walker's own mover. */
function reach(s: SubwayState, from: [number, number] = [0, room.spawnZ]) {
  setRoomSolids("subway", solids(s));
  const step = 0.25;
  const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
  const seen = new Map<string, [number, number]>([[key(...from), from]]);
  const queue: [number, number][] = [from];
  while (queue.length) {
    const [x, z] = queue.pop()!;
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const [nx, nz] = moveInterior("subway", x, z, dx, dz);
      if (Math.hypot(nx - x - dx, nz - z - dz) > 1e-6) continue;
      // Never a riser taller than a tread.
      if (Math.abs(floorAt(nx, nz) - floorAt(x, z)) > 0.19) continue;
      const k = key(nx, nz);
      if (!seen.has(k)) {
        seen.set(k, [nx, nz]);
        queue.push([nx, nz]);
      }
    }
  }
  return [...seen.values()];
}
afterEach(() => setRoomSolids("subway", null));

describe("subway layout", () => {
  it("is a Korea interior", () => {
    expect(isInterior("subway")).toBe(true);
    expect(belongsToWorld("subway", "korea")).toBe(true);
    expect(belongsToWorld("subway", "stanford")).toBe(false);
    expect(belongsToWorld("subway", "home")).toBe(false);
  });
  it("floors: stairs monotone, no riser over a tread", () => {
    let last = floorAt(0, room.maxZ);
    expect(last).toBeCloseTo(6.4);
    for (let z = room.maxZ; z > -4.5; z -= 0.05) {
      const x = z < 2 ? 3.3 : 0;
      const y = floorAt(x, z);
      expect(y).toBeLessThanOrEqual(last + 1e-9);
      expect(last - y).toBeLessThanOrEqual(0.19);
      last = y;
    }
    expect(floorAt(0, 10)).toBe(3.2);
    expect(floorAt(0, -10)).toBe(0);
  });
  it("gates closed: the paid side is out of reach", () => {
    const cells = reach(state(closed));
    expect(cells.some(([, z]) => z < 5.5)).toBe(false);
    expect(cells.some(([, z]) => z > 15 && z < 16)).toBe(true);
  });
  it("gates open: concourse, both flights and the platform, never past the screen doors", () => {
    const cells = reach(state(allOpen));
    expect(cells.some(([x, z]) => z < -15 && Math.abs(x) < 4)).toBe(true);
    expect(cells.some(([x, z]) => z > -4 && z < 2 && x < -2)).toBe(true);
    expect(cells.some(([x, z]) => z > -4 && z < 2 && x > 2)).toBe(true);
    expect(cells.some(([x, z]) => x > PLATFORM.half && z < -4)).toBe(false);
    expect(cells.some(([x, z]) => x < -PLATFORM.half && z < -4)).toBe(false);
    for (const [x, z] of cells) expect(inFurniture("subway", x, z)).toBe(false);
  });
  it("a docked train with closed doors keeps the player out; open doors let them in", () => {
    expect(reach(state(allOpen, true, false)).some(([x, z]) => aboard(x, z))).toBe(false);
    const cells = reach(state(allOpen, true, true));
    expect(cells.some(([x, z]) => aboard(x, z) && z < -15)).toBe(true);
    expect(cells.some(([x, z]) => aboard(x, z) && z > -13)).toBe(true);
    expect(cells.some(([x]) => x > CAR.outer)).toBe(false);
  });
  it("aboard with doors closed: the car only", () => {
    const cells = reach(state(closed, true, false), [6.6, -9]);
    expect(cells.every(([x, z]) => aboard(x, z))).toBe(true);
    // Both cars through the gangway.
    expect(cells.some(([, z]) => z < -15)).toBe(true);
  });
  it("exits stand in the Korea hub, apart from other prompts", () => {
    const others: [number, number][] = [[...FERRY_BOARD] as [number, number], [...AIRPORT_GATE] as [number, number]];
    for (const s of Object.values(STATIONS)) expect(canWalk(...s.surface, "korea"), s.id).toBe(true);
    for (const e of ENTRANCES) {
      expect(canWalk(e.x, e.z, "korea"), e.station).toBe(true);
      for (const o of others) expect(Math.hypot(e.x - o[0], e.z - o[1])).toBeGreaterThan(1.5);
    }
    const all = Object.values(STATIONS).map((s) => s.surface);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) expect(Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1])).toBeGreaterThan(1.5);
  });
  it("the exit mat is the top of the street stair", () => {
    expect(room.doorZ).toBeGreaterThan(STREET_STAIR.z1 - 1);
    expect(floorAt(0, room.doorZ)).toBeCloseTo(6.4);
  });
});

describe("subway timetable", () => {
  it("moves continuously, never with open doors", () => {
    let prev = trainAt(0).offset;
    for (let t = 0.02; t < CYCLE * 2; t += 0.02) {
      const now = trainAt(t);
      if (now.doors > 0) expect(now.offset).toBe(0);
      if (now.present && trainAt(t - 0.02).present) expect(Math.abs(now.offset - prev)).toBeLessThan(0.5);
      prev = now.offset;
    }
    expect(trainAt(T_OPEN - 0.01).doors).toBe(0);
    expect(trainAt(T_OPENED + 1).doors).toBe(1);
    expect(trainAt(T_CLOSED + 0.01).doors).toBe(0);
  });
  it("pulling in never makes the wait longer and caps it near 8 s", () => {
    for (let t = 0; t < CYCLE; t += 0.5) {
      const before = trainAt(t).nextIn;
      const shift = pullIn(t, 0);
      const after = trainAt(t + shift).nextIn;
      expect(after).toBeLessThanOrEqual(before + 1e-9);
      if (!trainAt(t).present) expect(after).toBeLessThanOrEqual(12);
    }
  });
  it("rides end docked, at rest, with the destination drawn", () => {
    for (const stops of [1, 2]) {
      const end = rideAt(1, stops);
      expect(end.station).toBe(0);
      expect(end.speed).toBeCloseTo(0);
      expect(end.done).toBe(true);
      expect(rideAt(0, stops).station).toBe(0);
      let last = 0;
      for (let u = 0; u <= 1; u += 0.01) {
        const r = rideAt(u, stops);
        expect(r.run).toBeGreaterThanOrEqual(last - 1e-9);
        last = r.run;
      }
      expect(rideAt(0.5, stops).station === null || stops === 2).toBe(true);
    }
    expect(rideSeconds(2)).toBeGreaterThan(rideSeconds(1));
  });
  it("destinations: nearest first", () => {
    expect(destinations("plaza")).toEqual(["pier", "airport"]);
    expect(stopsBetween("plaza", "airport")).toBe(2);
    expect(destinations("pier")).toHaveLength(2);
  });
  it("doors line up with the cars", () => {
    for (const d of DOORS) expect(d).toBeLessThan(-4.4);
  });
});

describe("subway stamps", () => {
  it("lists both Korea stamps", () => {
    const ids = STAMPS.map((s) => s.id);
    expect(ids).toContain("korea.subway");
    expect(ids).toContain("korea.subway-airport");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
