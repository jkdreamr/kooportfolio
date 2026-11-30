import { describe, expect, it } from "vitest";
import {
  canStand,
  canWalk,
  findPath,
  landmarkActionAt,
  moveWorld,
  walkHeightAt,
} from "../src/game/core/world";
import { MAX_STEP, hillCentre } from "../src/game/core/walkSurfaces";
import { seatedRootY } from "../src/game/core/seats";
import { indoorSeats, outdoorSeats, standSpot } from "../src/game/core/seatPlaces";
import { installWalkFloors } from "../src/game/core/walkFloors";
import { railForWorld } from "../src/game/core/islandRail";
import { campusStops } from "../src/game/core/campus";
import { KOREA_PICNIC } from "../src/game/core/koreaDistrict";
import { doorsInWorld } from "../src/game/core/world";

installWalkFloors();
import { inFurniture, setRoomSolids } from "../src/game/core/houseRooms";
import { roomFor } from "../src/game/core/room";
import { roomDressingSolids } from "../src/game/scenes/RoomDressing";
import { roomFurnitureSolids } from "../src/game/scenes/roomFurniture";
import type { WorldId } from "../src/game/core/worlds";

const WORLDS: WorldId[] = ["home", "stanford", "korea"];

/** Walk from (x, z) by small steps toward (tx, tz); returns the heights seen. */
function climb(world: WorldId, from: [number, number], dz: number, steps: number) {
  let [x, z] = from;
  const heights = [walkHeightAt(x, z, world)];
  for (let i = 0; i < steps; i++) {
    [x, z] = moveWorld(x, z, 0, dz, world);
    heights.push(walkHeightAt(x, z, world));
  }
  return { x, z, heights };
}

describe("the stargazing hill's stairs", () => {
  it.each(WORLDS)("%s: walking north from the foot climbs the stairs to the summit", (world) => {
    const [cx, cz] = hillCentre(world);
    const { z, heights } = climb(world, [cx, cz + 8.5], -0.1, 120);
    // Up onto the summit (the pad is ~2.3 m above the lawn)...
    expect(Math.max(...heights)).toBeGreaterThan(2.1);
    expect(z).toBeLessThan(cz + 2.5);
    // ...one tread at a time: no single move rises more than a step.
    for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i] - heights[i - 1])).toBeLessThanOrEqual(MAX_STEP);
  });

  it.each(WORLDS)("%s: the slopes are walls, not ramps", (world) => {
    const [cx, cz] = hillCentre(world);
    // From the east, west and north the hill stops the walker at its foot.
    for (const [sx, sz, dx, dz] of [
      [cx + 9, cz, -0.1, 0],
      [cx - 9, cz, 0.1, 0],
      [cx, cz - 9, 0, 0.1],
    ]) {
      let [x, z] = [sx, sz];
      for (let i = 0; i < 120; i++) [x, z] = moveWorld(x, z, dx, dz, world);
      expect(walkHeightAt(x, z, world)).toBe(0);
      expect(Math.hypot(x - cx, z - cz)).toBeGreaterThan(6.5);
    }
  });

  it.each(WORLDS)("%s: a tap on the summit routes up the stairs; the telescope works from there", (world) => {
    const [cx, cz] = hillCentre(world);
    const route = findPath([cx, cz + 8.5], [cx + 1.6, cz + 1.2], world);
    expect(route.length).toBeGreaterThan(3);
    const end = route.at(-1)!;
    expect(walkHeightAt(end[0], end[1], world)).toBeGreaterThan(2);
    expect(landmarkActionAt(cx + 1.6, cz + 1.2, world)).toBe("stargazing");
    // The telescope's tripod itself is solid.
    expect(canStand(cx, cz - 0.1, world)).toBe(false);
  });

  it.each(WORLDS)("%s: scenery and villagers still treat the hill as solid", (world) => {
    const [cx, cz] = hillCentre(world);
    expect(canWalk(cx, cz + 4, world)).toBe(false);
    expect(canStand(cx, cz + 4, world)).toBe(true);
  });
});

describe("house steps", () => {
  it("the Kappa house's front steps lift the walker", () => {
    // Kappa stands at (17, 14.5), drawn 1.5× wide: its steps run across
    // x = 17 just in front of the door at z 19.75.
    expect(walkHeightAt(17, 19.2, "stanford")).toBeGreaterThan(0.25);
    expect(walkHeightAt(17, 20, "stanford")).toBeGreaterThan(0.08);
    expect(walkHeightAt(17, 22, "stanford")).toBe(0);
    // Walking up to the door climbs onto the top step.
    let [x, z] = [17, 22.4];
    for (let i = 0; i < 60; i++) [x, z] = moveWorld(x, z, 0, -0.1, "stanford");
    expect(walkHeightAt(x, z, "stanford"), `${x},${z}`).toBeGreaterThan(0.25);
  });
});

describe("outdoor seats", () => {
  it.each(WORLDS)("%s: every bench and picnic table can be sat on and left", (world) => {
    const seats = outdoorSeats(world);
    expect(seats.length).toBeGreaterThan(5);
    expect(new Set(seats.map((s) => s.id)).size).toBe(seats.length);
    for (const seat of seats) {
      const [x, z] = standSpot(seat, world);
      expect(canStand(x, z, world), seat.id).toBe(true);
      expect(Math.hypot(x - seat.x, z - seat.z), seat.id).toBeLessThan(2.1);
      // Sitting puts the hips on the seat, never below the lawn.
      expect(seatedRootY(seat.top)).toBeGreaterThan(0.18);
    }
  });
  it("Home has the garden benches and the pergola picnic table", () => {
    const ids = outdoorSeats("home").map((s) => s.id);
    expect(ids.filter((id) => id.startsWith("garden-bench"))).toHaveLength(4);
    expect(ids.filter((id) => id.startsWith("pergola"))).toHaveLength(4);
  });
});

describe("indoor seats", () => {
  it.each(["office", "boathouse", "kitchen", "townhall", "secret", "music"])("%s: the hall benches can be sat on and left onto free floor", (scene) => {
    const room = roomFor(scene);
    const solids = [...roomDressingSolids(scene), ...roomFurnitureSolids(scene)];
    setRoomSolids(scene, solids);
    const seats = indoorSeats(scene, room);
    expect(seats.length).toBeGreaterThan(1);
    const free = (x: number, z: number) => Math.abs(x) <= room.walkX && z >= room.minZ && z <= room.maxZ && !inFurniture(scene, x, z);
    for (const seat of seats) {
      const [x, z] = standSpot(seat, "home", free);
      expect(free(x, z), seat.id).toBe(true);
    }
    setRoomSolids(scene, null);
  });
  it("the picture house has no hall benches (its seats have their own flow)", () => {
    expect(indoorSeats("theater", roomFor("theater"))).toEqual([]);
  });
});

describe("raised decks are floors at their real height", () => {
  it.each(["home", "stanford"] as const)("%s: the rail platform is climbed by its steps and walked on top", (world) => {
    const [sx, sz] = railForWorld(world).station;
    // From the street, west up the three steps onto the deck.
    let [x, z]: number[] = [sx + 4.4, sz];
    const heights: number[] = [];
    for (let i = 0; i < 160; i++) {
      [x, z] = moveWorld(x, z, -0.1, 0, world);
      heights.push(walkHeightAt(x, z, world));
    }
    // All the way to the track end of the deck, out past the lawn's edge,
    // stopping short of the coaches running past it.
    expect(x).toBeLessThan(sx - 8.9);
    expect(x).toBeGreaterThan(sx - 9.2);
    expect(walkHeightAt(x, z, world)).toBeCloseTo(0.85 - 0.18, 5);
    for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i] - heights[i - 1])).toBeLessThanOrEqual(MAX_STEP);
    // From the lawn beside it, the deck's side is a wall (no wading in).
    expect(canStand(sx - 4.7, sz + 2.25 + 0.2, world)).toBe(false);
    const [, nz] = moveWorld(sx - 4.7, sz + 3.2, 0, -2, world);
    expect(nz).toBeGreaterThan(sz + 2.25 + 0.29);
    // Its bench and sign posts stand on it.
    expect(canStand(sx - 5, sz - 1.2, world)).toBe(false);
  });
  it("Stanford's Oval lawn and Korea's picnic deck lift the walker onto them", () => {
    expect(walkHeightAt(...campusStops.oval, "stanford")).toBeCloseTo(0.365 - 0.18, 5);
    expect(walkHeightAt(KOREA_PICNIC[0] - 5, KOREA_PICNIC[1], "korea")).toBeCloseTo(0.31 - 0.18, 5);
    expect(walkHeightAt(KOREA_PICNIC[0] - 2, KOREA_PICNIC[1] - 3, "korea")).toBeCloseTo(0.37 - 0.18, 5);
  });
  it("the badminton pavilion's plinth is solid out to its drawn edge", () => {
    for (const world of WORLDS) {
      const door = doorsInWorld(world).find((d) => d.id === "badminton");
      if (!door) continue;
      const [fx, fz] = door.footprint;
      expect(canStand(fx, fz + 4.75, world)).toBe(false);
      expect(canStand(fx + 4 + 0.25, fz, world)).toBe(false);
    }
  });
});
