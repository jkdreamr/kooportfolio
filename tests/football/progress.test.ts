import { describe, expect, it } from "vitest";
import { bestsFor, dailyScore, RIVALS, starsFor, unlocked } from "../../src/game/core/football";
import { medalFor } from "../../src/game/core/medals";
import { stampById, stampEarned } from "../../src/game/core/passport";
import { dailyTask, DAILY_POOL } from "../../src/game/core/daily";

const apply = (bests: Record<string, number>, rows: [string, number, "max" | "count"][]) => {
  for (const [k, v, rule] of rows) bests[k] = rule === "count" ? (bests[k] ?? 0) + v : Math.max(bests[k] ?? 0, v);
  return bests;
};
const game = (rival: number, us: number, them: number, turnovers = 0, td = 2) => ({ mode: "season" as const, rival, us, them, won: us > them, td, picks: turnovers, turnovers, yards: 300 });

describe("stars, bests, medals, stamps, daily", () => {
  it("stars per game", () => {
    expect(starsFor(false, -3, 0)).toBe(0);
    expect(starsFor(true, 3, 2)).toBe(1);
    expect(starsFor(true, 3, 1)).toBe(2);
    expect(starsFor(true, 13, 0)).toBe(2);
    expect(starsFor(true, 14, 0)).toBe(3);
  });
  it("a win writes wins, stars, td, points, and unlocks the next rival", () => {
    const b = apply({}, bestsFor(game(0, 21, 10), {}));
    expect(b["football.wins.gulls"]).toBe(1);
    expect(b["football.stars.gulls"]).toBe(2);
    expect(b["football.td"]).toBe(2);
    expect(b["football.points"]).toBe(21);
    expect(b["football.stars-total"]).toBe(2);
    expect(unlocked(b, 1)).toBe(true);
    expect(unlocked(b, 2)).toBe(false);
    expect(medalFor("football", b)).toBe(1);
  });
  it("medal tiers: Coyotes, season, Dynasty", () => {
    const b: Record<string, number> = {};
    for (let i = 0; i < 4; i++) apply(b, bestsFor(game(i, 17, 10), b));
    expect(medalFor("football", b)).toBe(2);
    for (let i = 4; i < 6; i++) apply(b, bestsFor(game(i, 17, 10), b));
    expect(b["football.season"]).toBe(1);
    expect(b["football.stars-total"]).toBe(12);
    expect(medalFor("football", b)).toBe(3);
    for (let i = 0; i < 6; i++) apply(b, bestsFor(game(i, 28, 7), b));
    expect(b["football.stars-total"]).toBe(18);
    expect(medalFor("football", b)).toBe(4);
    expect(RIVALS).toHaveLength(6);
  });
  it("the two stamps", () => {
    const td = stampById("home.touchdown")!,
      league = stampById("home.league")!;
    expect(stampEarned(td, { memories: [], bests: { "football.td": 1 } })).toBe(true);
    expect(stampEarned(td, { memories: [], bests: {} })).toBe(false);
    expect(stampEarned(league, { memories: [], bests: { "football.season": 1 } })).toBe(true);
  });
  it("the daily task: score 14 in Football Daily", () => {
    const t = dailyTask("home.football-daily")!;
    expect(DAILY_POOL.home).toContain(t);
    const run = (score: number, daily: boolean) => ({ game: "football" as const, result: { mode: daily ? "daily" : "season", score, daily }, day: 1, at: 0 });
    expect(t.done(run(14, true), 1)).toBe(true);
    expect(t.done(run(13, true), 1)).toBe(false);
    expect(t.done(run(40, false), 1)).toBe(false);
    expect(dailyScore({ us: 7, yards: 140 })).toBe(14);
    const b = apply({}, bestsFor({ mode: "daily", rival: 0, us: 14, them: 0, won: true, td: 2, picks: 0, turnovers: 0, yards: 85 }, {}));
    expect(b["football.daily"]).toBe(18);
  });
});
