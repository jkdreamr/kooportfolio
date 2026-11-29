import { describe, expect, it } from "vitest";
import { CLUB_LENGTHS, dropPoint, maxScore, scoreName } from "../../src/game/core/golf/rules";
import { newRound, reduce, type Round } from "../../src/game/core/golf/round";
import { COURSES } from "../../src/game/core/golf/courses";
import { surfaceAt } from "../../src/game/core/golf/terrain";
import type { ShotInput } from "../../src/game/core/golf/types";

const start = (holes = [0]) => reduce(newRound({ course: "stanford", mode: "practice", seed: 5, holes, pins: holes.map(() => 1 as const) }), { type: "skipIntro" });
const hit = (r: Round, input: Partial<ShotInput>) =>
  reduce(reduce(r, { type: "shot", input: { club: "7i", type: "full", shape: 0, aim: 0, power: 1, contact: 0, ...input } }), { type: "settled" });

describe("golf rules (PLAN_GOLF §4.9)", () => {
  it("names every score", () => {
    expect(scoreName(1, 3)).toBe("Hole in one");
    expect(scoreName(1, 4)).toBe("Hole in one");
    expect(scoreName(1, 5)).toBe("Hole in one");
    expect(scoreName(2, 5)).toBe("Albatross");
    expect(scoreName(2, 4)).toBe("Eagle");
    expect(scoreName(3, 4)).toBe("Birdie");
    expect(scoreName(4, 4)).toBe("Par");
    expect(scoreName(5, 4)).toBe("Bogey");
    expect(scoreName(6, 4)).toBe("Double bogey");
    expect(scoreName(7, 4)).toBe("+3");
  });
  it("maximum score is double par", () => {
    expect([3, 4, 5].map(maxScore)).toEqual([6, 8, 10]);
  });
  it("a drop is on grass, within two club-lengths, not nearer the hole", () => {
    const hole = COURSES.stanford.holes[0];
    const pin = hole.pins[1];
    // The fairway bunker's edge as the reference.
    const ref: [number, number] = [20 - 9, -197];
    const [x, z] = dropPoint(hole, ref, pin);
    expect(Math.hypot(x - ref[0], z - ref[1])).toBeLessThanOrEqual(CLUB_LENGTHS + 1e-9);
    expect(Math.hypot(x - pin[0], z - pin[1])).toBeGreaterThanOrEqual(Math.hypot(ref[0] - pin[0], ref[1] - pin[1]) - 1e-9);
    expect(["fairway", "firstCut", "rough", "fringe", "tee"]).toContain(surfaceAt(hole, x, z));
  });
  it("out of bounds is stroke and distance at The Foothills: replay from the spot, +1", () => {
    let r = start();
    r = hit(r, { club: "D", aim: 0.5 }); // well right, over the OB line
    expect(r.last!.record.outcome).toBe("ob");
    const p = r.players[0];
    expect(p.strokes).toBe(2);
    expect(p.ball.x).toBeCloseTo(0, 6);
    expect(p.ball.z).toBeCloseTo(0, 6);
  });
  it("unplayable relief costs one stroke and moves the ball", () => {
    let r = start();
    r = hit(r, { club: "D", aim: -0.03 });
    r = reduce(r, { type: "next" });
    const before = r.players[0];
    const after = reduce(r, { type: "relief" }).players[0];
    expect(after.strokes).toBe(before.strokes + 1);
    expect(Math.hypot(after.ball.x - before.ball.x, after.ball.z - before.ball.z)).toBeLessThanOrEqual(CLUB_LENGTHS + 1e-9);
  });
  it("picks up at the maximum score", () => {
    let r = start();
    for (let i = 0; i < 12 && r.phase !== "holed"; i++) {
      r = hit(r, { club: "LW", type: "chip", power: 0.05, aim: Math.PI });
      if (r.phase === "rest") r = reduce(r, { type: "next" });
    }
    expect(r.phase).toBe("holed");
    expect(r.players[0].picked).toBe(true);
    expect(r.players[0].card[0]).toBe(8);
  });
  it("a tap-in adds a stroke", () => {
    let r = start();
    const pin = COURSES.stanford.holes[0].pins[1];
    r = { ...r, players: [{ ...r.players[0], ball: { x: pin[0], y: 0, z: pin[1] + 2.5 }, lie: { surface: "green", up: 0, side: 0 } }] };
    // A putt paced to die 0.15 m short of the hole.
    let best: Round | null = null;
    for (let p = 0.1; p < 0.6 && !best; p += 0.005) {
      const t = hit(r, { club: "P", type: "putt", power: p, aim: 0 });
      if (t.last!.record.tapIn) best = t;
    }
    expect(best).not.toBeNull();
    expect(best!.players[0].strokes).toBe(2);
    expect(best!.players[0].holed).toBe(true);
  });
});
