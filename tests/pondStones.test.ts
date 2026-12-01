import { describe, expect, it } from "vitest";
import { POND } from "../src/game/core/pond";
import { VILLAGE_FILL } from "../src/game/core/villageFill";
import { FILL_POND, pondStones } from "../src/game/world/pondStones";

describe("pond rim stones", () => {
  it("Stanford: the duck pond is ringed all the way round, unevenly", () => {
    const stones = pondStones("stanford");
    expect(stones.length).toBeGreaterThan(40);
    // Every 30° sector of the rim has a stone.
    const sectors = new Set(stones.map((s) => Math.floor(((Math.atan2((s.z - POND.z) / POND.radiusZ, (s.x - POND.x) / POND.radiusX) + Math.PI) / Math.PI) * 6) % 12));
    expect(sectors.size).toBe(12);
    // Not a ring of identical rocks: many sizes, anchors among them.
    expect(new Set(stones.map((s) => s.size.toFixed(2))).size).toBeGreaterThan(15);
    expect(stones.filter((s) => s.size > 0.55).length).toBeGreaterThan(3);
    for (const s of stones) {
      // On the rim, not out in the water or the lawn.
      const rho = Math.hypot((s.x - POND.x) / POND.radiusX, (s.z - POND.z) / POND.radiusZ);
      expect(rho).toBeGreaterThan(0.9);
      expect(rho).toBeLessThan(1.5);
      // Base below the lawn (0.2): none floats or shows a flat bottom.
      expect(s.y).toBeLessThan(0.2);
    }
  });

  it("Home: the little pond of the village fill has its own, smaller stones", () => {
    const ponds = VILLAGE_FILL.home.filter(([kind]) => kind === "pond");
    expect(ponds.length).toBe(1);
    const [, px, pz] = ponds[0];
    const stones = pondStones("home");
    expect(stones.length).toBeGreaterThan(14);
    for (const s of stones) {
      expect(Math.hypot((s.x - px) / FILL_POND[0], (s.z - pz) / FILL_POND[1])).toBeLessThan(1.8);
      expect(s.size).toBeLessThan(0.4);
      expect(s.y).toBeLessThan(0.2);
    }
  });

  it("Korea: the pavilion pond takes the same stones, and only that pond", () => {
    const stones = pondStones("korea");
    expect(stones.length).toBeGreaterThan(40);
    expect(new Set(stones.map((s) => s.size.toFixed(2))).size).toBeGreaterThan(15);
    for (const s of stones) {
      const rho = Math.hypot((s.x - POND.x) / POND.radiusX, (s.z - POND.z) / POND.radiusZ);
      expect(rho).toBeGreaterThan(0.9);
      expect(rho).toBeLessThan(1.5);
      expect(s.y).toBeLessThan(0.2);
    }
  });
});
