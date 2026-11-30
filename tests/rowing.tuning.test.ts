import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { playRace, type RowResult } from "./rowSim";
import { V_MAX, type Cup } from "../src/game/core/rowing";
import type { RowBot } from "../src/game/core/rowRival";

const SEEDS = 40;
const CUPS: Cup[] = ["novice", "varsity", "head"];
const cache: Record<string, RowResult[]> = {};
const runs = (bot: RowBot, cup: Cup, band = true) =>
  (cache[`${bot}/${cup}/${band}`] ??= Array.from({ length: SEEDS }, (_, i) => playRace(bot, cup, i + 1, { band })));
const rate = (rs: RowResult[], f: (r: RowResult) => boolean) => rs.filter(f).length / rs.length;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe("Regatta tuning bots (Grand Prix, seeds 1–40 per cup)", () => {
  it("prints the table", () => {
    const lines = ["bot        " + CUPS.map((c) => c.padEnd(26)).join("")];
    for (const bot of ["passenger", "centre", "line", "ace", "masher"] as RowBot[])
      lines.push(
        bot.padEnd(11) +
          CUPS.map((c) => {
            const rs = runs(bot, c);
            const places = [1, 2, 3, 4].map((n) => rs.filter((r) => r.place === n).length).join("/");
            return `${places} ${median(rs.map((r) => r.time)).toFixed(1)}s`.padEnd(26);
          }).join(""),
      );
    try {
      writeFileSync(process.env.ROW_TUNING_OUT ?? "/dev/null", lines.join("\n") + "\n");
    } catch {
      /* optional printout */
    }
    console.log(lines.join("\n"));
  }, 600_000);
  it("Passenger (no steering, mashes boost) finishes 4th", () => {
    for (const c of CUPS) expect(rate(runs("passenger", c), (r) => r.place === 4)).toBeGreaterThanOrEqual(0.95);
  }, 600_000);
  // Casual = Centre (holds the middle, never boosts); practiced = Line (the
  // painted line, boosts, drafts); Ace shaves apexes. Seeds 1–40:
  //                 Easy (novice)    Medium (varsity)   Hard (head)
  //   before  casual 18/10/10/2      0/5/17/18          0/6/12/22
  //           line   36/3/1/0       16/12/9/3          11/12/9/8
  //           ace    38/2/0/0       12/13/11/4         13/10/7/10
  //   after   casual 16/14/6/4       0/3/11/26          0/0/5/35
  //           line   35/3/1/1        7/11/9/13          4/10/11/15
  //           ace    36/3/0/1       17/9/7/7            4/10/15/11
  // Easy is unchanged on purpose; Medium/Hard crews race a planned line.
  it("Easy stays beatable: Centre (a new player) wins Novice ≥ 30%", () => {
    expect(rate(runs("centre", "novice"), (r) => r.place === 1)).toBeGreaterThanOrEqual(0.3);
  }, 600_000);
  it("Centre never wins Varsity or Head and is mostly 3rd/4th there", () => {
    for (const c of ["varsity", "head"] as Cup[]) {
      expect(rate(runs("centre", c), (r) => r.place >= 3)).toBeGreaterThanOrEqual(0.85);
      expect(rate(runs("centre", c), (r) => r.place === 1)).toBe(0);
    }
  }, 600_000);
  it("Line wins Novice ≥ 85%, and beats Centre", () => {
    expect(rate(runs("line", "novice"), (r) => r.place === 1)).toBeGreaterThanOrEqual(0.85);
    for (const c of CUPS) expect(median(runs("line", c).map((r) => r.place))).toBeLessThanOrEqual(median(runs("centre", c).map((r) => r.place)));
  }, 600_000);
  // The pace→win curve is a cliff (Varsity 0.914 → 42%, 0.919 → 12%), so
  // the bounds are wide; both used to be 40% / 27.5% for Line.
  it("Medium and Hard are hard: Line wins Varsity 5–30%, Head ≤ 20%; Ace wins Varsity 20–60%, Head ≤ 25%", () => {
    const v = rate(runs("line", "varsity"), (r) => r.place === 1);
    expect(v).toBeGreaterThanOrEqual(0.05);
    expect(v).toBeLessThanOrEqual(0.3);
    expect(rate(runs("line", "head"), (r) => r.place === 1)).toBeLessThanOrEqual(0.2);
    const a = rate(runs("ace", "varsity"), (r) => r.place === 1);
    expect(a).toBeGreaterThanOrEqual(0.2);
    expect(a).toBeLessThanOrEqual(0.6);
    const h = rate(runs("ace", "head"), (r) => r.place === 1);
    expect(h).toBeGreaterThan(0);
    expect(h).toBeLessThanOrEqual(0.25);
  }, 600_000);
  // 2.5× (was 2.2×): the bridge is now one arch between solid abutments, and
  // random steering spends a while against them before sliding through.
  it("Masher (random steering at 3 Hz) always finishes inside 2.5× the winner", () => {
    for (const c of CUPS) for (const r of runs("masher", c)) expect(r.time).toBeLessThan(2.5 * r.winner);
  }, 600_000);
  it("no rival ever exceeds 12 × 1.28 × 1.20", () => {
    for (const bot of ["line", "ace", "passenger"] as RowBot[]) for (const c of CUPS) for (const r of runs(bot, c)) expect(r.maxRivalV).toBeLessThanOrEqual(V_MAX + 1e-9);
  }, 600_000);
  it("overtaking exists: the Line bot makes a median of ≥ 3 passes", () => {
    for (const c of CUPS) expect(median(runs("line", c).map((r) => r.passes))).toBeGreaterThanOrEqual(3);
  }, 600_000);
  it("fair banding: the Line bot's win rate with banding off is within 15 points", () => {
    const on = rate(runs("line", "novice"), (r) => r.place === 1),
      off = rate(runs("line", "novice", false), (r) => r.place === 1);
    expect(Math.abs(on - off)).toBeLessThanOrEqual(0.15);
  }, 600_000);
});
