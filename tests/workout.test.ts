import { describe, expect, it } from "vitest";
import {
  EXERCISES,
  STAMP_REPS,
  doRep,
  repLift,
  startSet,
  workoutStationAt,
} from "../src/game/core/workout";
import { REP_DEBOUNCE_MS } from "../src/game/core/reps";
import { canWalk } from "../src/game/core/world";

describe("workout yard freestyle reps", () => {
  it("counts every press as a rep, with no limit, and ignores key bounce", () => {
    let s = startSet("pushup");
    for (let i = 0; i < 25; i++) s = doRep(s, 1000 + i * 150);
    expect(s.reps).toBe(25);
    expect(s.reps).toBeGreaterThanOrEqual(STAMP_REPS);
    const bounced = doRep(s, 1000 + 24 * 150 + REP_DEBOUNCE_MS - 10);
    expect(bounced).toBe(s);
  });
  it("animates a rep up and back down, and a fast press resumes from the current height", () => {
    const s = doRep(startSet("pullup"), 1000);
    const ms = s.repMs;
    expect(repLift(s, 1000)).toBe(0);
    expect(repLift(s, 1000 + ms / 2)).toBeCloseTo(1);
    expect(repLift(s, 1000 + ms)).toBe(0);
    const at = 1000 + ms * 0.3;
    const before = repLift(s, at);
    const next = doRep(s, at);
    expect(next.reps).toBe(2);
    expect(repLift(next, at)).toBeCloseTo(before);
  });
  it("offers each station from a walkable spot in front of it", () => {
    for (const e of EXERCISES) {
      expect(canWalk(e.prompt[0], e.prompt[1], "korea"), e.id).toBe(true);
      expect(workoutStationAt(e.prompt[0], e.prompt[1])?.id).toBe(e.id);
    }
  });
});
