/**
 * Banner Rush ladder (Foresight rungs): seeded bot-vs-bot proofs that each AI tier beats
 * the one below it most of the time (ai/tuning.ts). Deterministic.
 */
import { describe, expect, it } from "vitest";
import { AI_TIERS } from "../../src/game/core/bannerRush/types";
import { duel } from "./ladderSim";

describe("Banner Rush ladder: each tier beats the one below (Foresight rungs)", () => {
  for (let i = 5; i <= 7; i++) {
    const hi = AI_TIERS[i],
      lo = AI_TIERS[i - 1];
    it(`T-L${i} ${hi} beats ${lo} in most of 32 seeded games`, () => {
      const r = duel(hi, lo, 8, 1000 + i * 101);
      console.info(`[T-L${i}] ${hi} vs ${lo}: ${(r * 100).toFixed(0)}%`);
      expect(r).toBeGreaterThanOrEqual(0.6);
    });
  }
  it("T-L8 Legend beats a Captain-level player (a decent player's stand-in) more than two times in three", () => {
    const r = duel("legend", "captain", 4, 7000);
    console.info(`[T-L8] legend vs captain: ${(r * 100).toFixed(0)}%`);
    expect(r).toBeGreaterThanOrEqual(0.65);
  });
});
