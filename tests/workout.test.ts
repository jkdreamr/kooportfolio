import { describe, expect, it } from "vitest";
import {
  EXERCISES,
  GOOD_MS,
  SET_SECONDS,
  judgeOffset,
  repLift,
  setOver,
  startSet,
  tapSet,
  tickSet,
  workoutStationAt,
} from "../src/game/core/workout";
import { canWalk } from "../src/game/core/world";

describe("workout yard rhythm sets", () => {
  it("judges taps by distance from the beat", () => {
    expect(judgeOffset(0)).toBe("Perfect");
    expect(judgeOffset(-150)).toBe("Good");
    expect(judgeOffset(260)).toBe("Miss");
  });
  it("counts on-beat taps as reps with a growing combo and refuses double taps", () => {
    let s = startSet("pushup", 0);
    const beat = s.beatMs;
    s = tapSet(s, beat + 10);
    expect([s.reps, s.combo, s.judgment]).toEqual([1, 1, "Perfect"]);
    const again = tapSet(s, beat + 40);
    expect([again.reps, again.combo, again.judgment]).toEqual([1, 0, "Miss"]);
    s = tapSet(s, 2 * beat - 150);
    expect([s.reps, s.combo, s.judgment]).toEqual([2, 2, "Good"]);
    expect(s.score).toBeGreaterThan(100);
  });
  it("breaks the combo when a beat passes untapped, and ends after the set", () => {
    let s = startSet("situp", 0);
    s = tapSet(s, s.beatMs);
    expect(tickSet(s, 2 * s.beatMs)).toBe(s);
    const lapsed = tickSet(s, 2 * s.beatMs + GOOD_MS + 1);
    expect([lapsed.combo, lapsed.misses]).toEqual([0, 1]);
    expect(setOver(s, SET_SECONDS * 1000)).toBe(true);
    expect(tapSet(s, SET_SECONDS * 1000 + 5)).toBe(s);
  });
  it("animates a rep up and back down within its beat", () => {
    const s = tapSet(startSet("pullup", 0), 1250);
    expect(repLift(s, 1250)).toBe(0);
    expect(repLift(s, 1250 + 0.45 * 1250 * 0.9)).toBeGreaterThan(0.9);
    expect(repLift(s, 1250 + 1250)).toBe(0);
  });
  it("offers each station from a walkable spot in front of it", () => {
    for (const e of EXERCISES) {
      expect(canWalk(e.prompt[0], e.prompt[1], "korea"), e.id).toBe(true);
      expect(workoutStationAt(e.prompt[0], e.prompt[1])?.id).toBe(e.id);
    }
  });
});
