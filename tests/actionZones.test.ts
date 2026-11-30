import { describe, expect, it } from "vitest";
import { actionZones, airportZone, boxGap, canStand, doorsInWorld, landmarkActionAt, ZONE_REACH } from "../src/game/core/world";
import { isNearPhotoBooth, PHOTO_BOOTH_ORIGIN } from "../src/game/core/photoBoothLayout";
import { WORLD_IDS } from "../src/game/core/worlds";
import { FERRY_BOARD, FERRY_REACH, FERRY_ZONES, nearFerry } from "../src/game/core/hanRiver";
import { FOOD_REACH, FOOD_STALLS, foodStallAt } from "../src/game/world/korea/food/stalls";

/**
 * Doorless things (the bulletin board, the golf pavilion, the airport, the
 * photo booth) answer K anywhere alongside them, not on one spot: from every
 * side a visitor can stand on, within reach of the footprint, the prompt is
 * theirs. Door buildings keep their door spot.
 */
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** Standable points ~1 m out from each side of a box, along that side. */
function around(box: readonly number[], out = 1) {
  return SIDES.map(([sx, sz]) => {
    const pts: [number, number][] = [];
    for (let t = -1; t <= 1; t += 0.25) {
      const x = box[0] + (sx ? sx * (box[2] + out) : t * box[2]);
      const z = box[1] + (sz ? sz * (box[3] + out) : t * box[3]);
      pts.push([x, z]);
    }
    return pts;
  });
}

describe("doorless things answer from all round them", () => {
  it.each(WORLD_IDS)("%s: bulletin and golf prompt from every reachable side", (world) => {
    for (const [id, box] of actionZones(world)) {
      let sides = 0;
      for (const side of around(box)) {
        const standable = side.filter(([x, z]) => canStand(x, z, world));
        if (!standable.length) continue;
        sides++;
        // Every standable spot along that side gets this prompt (or a
        // nearer doorless thing's, never nothing).
        for (const [x, z] of standable) expect(landmarkActionAt(x, z, world), `${world} ${id} at ${x.toFixed(1)},${z.toFixed(1)}`).not.toBe("");
        expect(standable.some(([x, z]) => landmarkActionAt(x, z, world) === id), `${world} ${id}`).toBe(true);
      }
      expect(sides, `${world} ${id}: reachable sides`).toBeGreaterThanOrEqual(2);
      // Out of reach, it is quiet.
      expect(landmarkActionAt(box[0] + box[2] + ZONE_REACH + 1.5, box[1], world)).not.toBe(id);
    }
  });

  it.each(WORLD_IDS)("%s: the airport answers along the terminal, apron and jet", (world) => {
    const zone = airportZone(world);
    let reachable = 0;
    for (const side of around(zone, 1))
      for (const [x, z] of side) {
        if (!canStand(x, z, world)) continue;
        reachable++;
        expect(boxGap(x, z, zone)).toBeLessThan(ZONE_REACH);
      }
    expect(reachable).toBeGreaterThan(8);
  });

  it("the photo booth answers from its sides and back, not only its opening", () => {
    const [x, , z] = PHOTO_BOOTH_ORIGIN;
    for (const [dx, dz] of [[2.6, 0], [-2.6, 0], [0, -2.4], [0, 2.4], [0, 0]]) expect(isNearPhotoBooth(x + dx, z + dz), `${dx},${dz}`).toBe(true);
    expect(isNearPhotoBooth(x + 4.5, z)).toBe(false);
  });

  it("door buildings keep their door spot (no zone added for them)", () => {
    for (const world of WORLD_IDS) {
      const ids = actionZones(world).map(([id]) => id);
      for (const door of doorsInWorld(world)) expect(ids).not.toContain(door.id);
    }
  });

  it("the ferry answers along the pier and the boat alongside it", () => {
    // The old prompt point still works, from the bank end.
    expect(nearFerry(...FERRY_BOARD)).toBe(true);
    let reachable = 0;
    for (const zone of FERRY_ZONES)
      for (const side of around(zone))
        for (const [x, z] of side) {
          if (!canStand(x, z, "korea")) continue;
          reachable++;
          expect(nearFerry(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
        }
    // The pier's two long sides and the bank end at least.
    expect(reachable).toBeGreaterThan(8);
    // Out along the promenade, it is quiet.
    const [cx, cz, hx] = FERRY_ZONES[0];
    expect(nearFerry(cx + hx + FERRY_REACH + 1, cz + 2.5)).toBe(false);
  });

  it.each(FOOD_STALLS.map((s) => [s.id, s] as const))("food %s answers along its whole counter front", (id, stall) => {
    const [cx, cz, hx, hz] = stall.zone;
    // Every standable point 1 m in front of the counter, end to end.
    let front = 0;
    for (let t = -1; t <= 1; t += 0.125) {
      const x = cx + t * hx,
        z = cz + hz + 1;
      if (!canStand(x, z, "korea")) continue;
      front++;
      expect(foodStallAt(x, z)?.id, `${id} at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(id);
    }
    expect(front, `${id}: standable front`).toBeGreaterThan(id === "pocha" ? 3 : 8);
    // From any other reachable side, some stall answers (the nearest).
    for (const side of around(stall.zone))
      for (const [x, z] of side) if (canStand(x, z, "korea")) expect(foodStallAt(x, z), `${id} at ${x.toFixed(1)},${z.toFixed(1)}`).toBeDefined();
    // The old prompt point is inside reach; well beyond the counter, quiet.
    expect(foodStallAt(...stall.prompt)?.id).toBe(id);
    expect(foodStallAt(cx, cz + hz + FOOD_REACH + 1.5)?.id).not.toBe(id);
  });
});
