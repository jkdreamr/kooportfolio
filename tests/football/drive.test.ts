import { describe, expect, it } from "vitest";
import { applyKick, createGame, FG_P, kickSpec, RIVALS, simulateDrive, TD_BASE, TD_PER_YARD } from "../../src/game/core/football";
import { attemptFor, snapClock } from "../../src/game/core/stadiumChallenge";

describe("simulated rival drives", () => {
  it("score frequencies match the table within ±3% over 20,000 draws", () => {
    for (const [rival, start] of [
      [0, 25],
      [3, 40],
      [5, 18],
    ] as const) {
      const s = createGame({ seed: 77, rival });
      let td = 0,
        fg = 0;
      const n = 20_000;
      for (let k = 0; k < n; k++) {
        s.quarter = 1;
        s.clock = 45;
        simulateDrive(s, start);
        if (s.rivalPoints === 7) td++;
        else if (s.rivalPoints === 3) fg++;
      }
      const off = RIVALS[rival].off;
      expect(Math.abs(td / n - off * (TD_BASE + TD_PER_YARD * start))).toBeLessThan(0.03);
      expect(Math.abs(fg / n - off * FG_P)).toBeLessThan(0.03);
    }
  });
  it("a rival drive that would run out the clock in Q4 ends the game", () => {
    const s = createGame({ seed: 1, debug: { quarter: 4, clock: 3 } });
    simulateDrive(s, 25);
    expect(s.endAfterTicker).toBe(true);
    expect(s.clock).toBe(0);
  });
});

describe("kick hand-off", () => {
  it("the PAT is a 33-yard kick with no wind and no clocks", () => {
    const s = createGame({ seed: 4 });
    s.kick = "pat";
    s.kickYards = 33;
    s.phase = "kick";
    const k = kickSpec(s);
    const a = attemptFor(k.seed, k.rung, k.kickNo, k.yards);
    expect(a.yards).toBe(33);
    expect(a.spot.wind).toBe(0);
    expect(a.spot.x).toBe(0);
    expect(Number.isFinite(snapClock(a.rung))).toBe(false);
  });
  it("field goals use the quarter's rung (clocks and wind) and score 3; a miss gives the rival the ball", () => {
    const s = createGame({ seed: 4, debug: { down: 4, ballOn: 70, quarter: 2 } });
    s.kick = "fg";
    s.kickYards = 47;
    s.phase = "kick";
    expect(kickSpec(s).rung).toBe(5);
    expect(Number.isFinite(snapClock(kickSpec(s).rung))).toBe(true);
    applyKick(s, "Good");
    expect(s.score[0]).toBe(3);
    const m = createGame({ seed: 4, debug: { down: 4, ballOn: 70 } });
    m.kick = "fg";
    m.kickYards = 47;
    m.phase = "kick";
    applyKick(m, "Blocked");
    expect(m.score[0]).toBe(0);
    expect(m.phase).toBe("rival");
    expect(m.kickNo).toBe(1);
  });
});
