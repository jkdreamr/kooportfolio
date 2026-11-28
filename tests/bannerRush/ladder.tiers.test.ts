/**
 * Banner Rush ladder (lower rungs): seeded bot-vs-bot proofs that each AI tier beats
 * the one below it most of the time (ai/tuning.ts). Deterministic.
 */
import { describe, expect, it } from "vitest";
import { AI_TIERS } from "../../src/game/core/bannerRush/types";
import { duel } from "./ladderSim";

describe("Banner Rush ladder: each tier beats the one below (lower rungs)", () => {
  for (let i = 1; i <= 4; i++) {
    const hi = AI_TIERS[i],
      lo = AI_TIERS[i - 1];
    it(`T-L${i} ${hi} beats ${lo} in most of 32 seeded games`, () => {
      const r = duel(hi, lo, 8, 1000 + i * 101);
      console.info(`[T-L${i}] ${hi} vs ${lo}: ${(r * 100).toFixed(0)}%`);
      expect(r).toBeGreaterThanOrEqual(0.6);
    });
  }
});
