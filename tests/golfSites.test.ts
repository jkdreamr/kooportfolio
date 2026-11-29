import { describe, expect, it } from "vitest";
import { GOLF_SITES } from "../src/game/core/golfSites";
import { canWalk, destinationsInWorld, findPath } from "../src/game/core/world";
import { STANFORD_NPC_WALKS } from "../src/game/core/stanfordLayout";
import { onStanfordLand } from "../src/shared/stanford-ground";
import { isOnKoreaLand } from "../src/game/core/koreaDistrict";
import { HERO_SPOTS } from "../src/game/core/heroSpots";

describe("golf pavilions on the islands (PLAN_GOLF §2.1)", () => {
  for (const world of ["stanford", "korea"] as const) {
    const site = GOLF_SITES[world];
    it(`${world}: prompt is walkable, reachable, on land and clear of other places`, () => {
      const [px, pz] = site.prompt;
      expect(canWalk(px, pz, world)).toBe(true);
      expect(world === "stanford" ? onStanfordLand(px, pz, 3) : isOnKeaLand(px, pz)).toBe(true);
      for (const d of destinationsInWorld(world)) {
        if (d.id === "golf") continue;
        expect(Math.hypot(d.x - px, d.z - pz), d.id).toBeGreaterThanOrEqual(6);
      }
      if (world === "stanford")
        for (const walk of Object.values(STANFORD_NPC_WALKS))
          for (const [x, z] of walk) expect(Math.hypot(x - px, z - pz)).toBeGreaterThanOrEqual(6);
      const hero = HERO_SPOTS[world].position;
      expect(findPath([hero[0], hero[1]], [px, pz], world).length).toBeGreaterThan(0);
    });
    it(`${world}: the pavilion's solid blocks walking`, () => {
      const [x, z] = site.solid;
      expect(canWalk(x, z, world)).toBe(false);
    });
  }
});
const isOnKeaLand = (x: number, z: number) => isOnKoreaLand(x, z, 3);
