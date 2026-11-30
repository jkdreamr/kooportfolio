import { beforeAll, describe, expect, it } from "vitest";
import { actionZones, airportZone, boxGap, canStand, doorsInWorld, findPath, solidSourcesInWorld, WALK_PAD, ZONE_REACH } from "../src/game/core/world";
import { installWalkFloors } from "../src/game/core/walkFloors";
import { FILL_SOLIDS, installFillSolids, placeRect, VILLAGE_FILL } from "../src/game/core/villageFill";
import { activate, pickFocus, positionOf, verbOf } from "../src/game/core/interactables";
import { useGame } from "../src/game/core/store";
import { buildFill } from "../src/game/world/VillageFill";
import { fillInteractables, fx } from "../src/game/world/villageFillItems";

installWalkFloors();
installFillSolids();
const WORLDS = ["home", "stanford"] as const;
/** Where a visitor arrives (the census spots). */
const SPAWN = { home: [0, 5], stanford: [-22.5, 46.8] } as const;

describe("village fill: interactables", () => {
  for (const world of WORLDS) {
    const items = fillInteractables(world);
    it(`${world}: every item has a prompt and a handler`, () => {
      // The list, for the record (ids are unique within their room).
      const ids = items.map((item) => `${item.room}/${item.id}`);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of items) {
        expect(item.label.trim(), item.id).not.toBe("");
        expect(verbOf(item).trim(), item.id).not.toBe("");
        expect(typeof item.use, item.id).toBe("function");
      }
      expect(items.length).toBeGreaterThan(world === "home" ? 25 : 40);
    });
    it(`${world}: every prop but the trees has one`, () => {
      VILLAGE_FILL[world].forEach(([kind, x, z], i) => {
        if (kind === "oak" || kind === "palm") return;
        const near = items.some((item) => {
          const [ix, iz] = positionOf(item);
          return item.id.includes(`-${i}`) && Math.hypot(ix - x, iz - z) < 3;
        });
        expect(near, `${kind} #${i}`).toBe(true);
      });
    });
    it(`${world}: no prompt where a door, the airport or a K zone already has one`, () => {
      const zones = [airportZone(world), ...actionZones(world).map(([, box]) => box)];
      for (const item of items.filter((entry) => !entry.position)) {
        const reach = item.reach ?? 2.3;
        for (const zone of zones) expect(boxGap(item.x, item.z, zone), item.id).toBeGreaterThan(reach + ZONE_REACH - 0.6);
        for (const door of doorsInWorld(world)) expect(Math.hypot(door.x - item.x, door.z - item.z), `${item.id} ${door.id}`).toBeGreaterThan(reach + 1.9 - 0.6);
      }
    });
    it(`${world}: using each says something and plays its effect`, () => {
      for (const item of items.filter((entry) => entry.kind !== "sit")) {
        useGame.setState({ notice: "" });
        fx.t += 10;
        expect(activate(item, "script"), item.id).toBe(true);
        expect(useGame.getState().notice, item.id).not.toBe("");
        expect(fx.slots[(fx.next + fx.slots.length - 1) % fx.slots.length].at, item.id).toBe(fx.t);
      }
    });
    it(`${world}: each is reachable on foot, and the nearest prompt there is its own (or a neighbour's)`, () => {
      const [sx, sz] = SPAWN[world];
      for (const item of items.filter((entry) => !entry.position)) {
        // A standable spot within reach of the item.
        const reach = (item.reach ?? 2.3) - 0.2;
        let spot: [number, number] | null = null;
        for (let a = 0; a < 16 && !spot; a++)
          for (const d of [0.9, 1.3, 1.7])
            if (d <= reach) {
              const x = item.x + Math.cos((a * Math.PI) / 8) * d,
                z = item.z + Math.sin((a * Math.PI) / 8) * d;
              if (canStand(x, z, world)) {
                spot = [x, z];
                break;
              }
            }
        expect(spot, `${item.id}: nowhere to stand in reach`).not.toBeNull();
        expect(findPath([sx, sz], spot!, world).length, `${item.id}: no path`).toBeGreaterThan(0);
        expect(pickFocus(items, spot![0], spot![1]), item.id).not.toBeNull();
      }
    }, 120000);
  }
});

describe("village fill: art and solids", () => {
  it("draws on every tier, with far less garnish on low", () => {
    for (const world of WORLDS) {
      const high = buildFill(world, "high").parts.length,
        low = buildFill(world, "low").parts.length;
      expect(low).toBeLessThan(high * 0.75);
      expect(low).toBeGreaterThan(0);
    }
  });
  it("every solid piece has a walk solid, and doors stay reachable", () => {
    for (const world of WORLDS) {
      const solids = solidSourcesInWorld(world).filter((s) => s.source === "villageFill");
      const expected = VILLAGE_FILL[world].flatMap(([kind, x, z, turn]) => (FILL_SOLIDS[kind] ?? []).map((r) => placeRect(x, z, turn, r)));
      expect(solids.map((s) => s.solid)).toEqual(expected);
      for (const [cx, cz] of expected) expect(canStand(cx, cz, world)).toBe(false);
      const [sx, sz] = SPAWN[world];
      for (const door of doorsInWorld(world)) {
        if (!canStand(door.x, door.z, world)) continue;
        expect(findPath([sx, sz], [door.x, door.z], world).length, `${world} ${door.id}`).toBeGreaterThan(0);
      }
    }
  }, 120000);
  it("no fill solid overlaps another solid (a walker can pass round each)", () => {
    for (const world of WORLDS) {
      const all = solidSourcesInWorld(world);
      for (const { source, solid } of all) {
        if (source !== "villageFill") continue;
        const [cx, cz, hw, hd] = solid;
        const around = [
          [cx + hw + WALK_PAD + 0.15, cz],
          [cx - hw - WALK_PAD - 0.15, cz],
          [cx, cz + hd + WALK_PAD + 0.15],
          [cx, cz - hd - WALK_PAD - 0.15],
        ].filter(([x, z]) => canStand(x, z, world));
        expect(around.length, `${world} ${solid}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

beforeAll(() => {
  useGame.setState({ notice: "" });
});
