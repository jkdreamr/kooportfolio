import { describe, expect, it } from "vitest";
import {
  CYCLE_LOOPS,
  FERRY_BOARD,
  FERRY_CYCLE,
  FERRY_LENGTH,
  PICNIC_SEATS,
  RAMEN_COOKER_SPOT,
  canBoard,
  ferryAt,
  onLoop,
  type FerryState,
} from "../src/game/core/hanRiver";
import { activitySpots, freshActivities, stepRegionalActivity } from "../src/game/core/regionalActivities";
import { canWalk } from "../src/game/core/world";

const state = (): FerryState => ({ x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 });

describe("Han River life", () => {
  it("docks the ferry at its pier, then loops the south channel without jumps", () => {
    const s = ferryAt(2, state());
    expect(canBoard(s)).toBe(true);
    expect(canBoard(ferryAt(20, state()))).toBe(false);
    const a = state(),
      b = state();
    for (let t = 0; t < FERRY_CYCLE * 2; t += 0.1) {
      ferryAt(t, a);
      ferryAt(t + 0.1, b);
      expect(Math.abs(b.x - a.x), `t=${t}`).toBeLessThan(0.6);
      const turn = Math.abs(Math.sin((b.heading - a.heading) / 2));
      expect(turn, `t=${t}`).toBeLessThan(0.1);
      // The hull (half-length) stays inside the river's walls (x -12..62).
      expect(a.x - FERRY_LENGTH / 2).toBeGreaterThan(-12);
      expect(a.x + FERRY_LENGTH / 2).toBeLessThan(62);
    }
  });
  it("puts the boarding spot, picnic seats and ramen cooker on walkable ground", () => {
    expect(canWalk(...FERRY_BOARD, "korea")).toBe(true);
    for (const [x, z] of PICNIC_SEATS) expect(canWalk(x, z + 1.1, "korea")).toBe(true);
    expect(canWalk(...RAMEN_COOKER_SPOT, "korea")).toBe(true);
  });
  it("keeps cyclists on their lanes", () => {
    const p = { x: 0, z: 0, heading: 0 };
    for (const loop of CYCLE_LOOPS)
      for (let s = 0; s < 400; s += 0.7) {
        onLoop(loop, s, p);
        expect(Math.abs(p.z - loop.z)).toBeLessThanOrEqual(0.43);
        expect(canWalk(p.x, p.z, "korea"), `${p.x},${p.z}`).toBe(true);
      }
  });
  it("fills the same ramen bowl at the convenience-store cooker", () => {
    const spot = activitySpots.find((s) => s.id === "ramen-1")!;
    expect(spot.world).toBe("korea");
    const s = stepRegionalActivity(freshActivities(), "ramen-1", 0);
    expect(s.bowl).toBe(true);
    expect(stepRegionalActivity(s, "picnic", 1).mealsServed).toBe(1);
  });
});
