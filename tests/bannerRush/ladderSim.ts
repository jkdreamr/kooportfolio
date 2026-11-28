/** Seeded match runners for the ladder tests (no test code here). */
import { createMatch, step } from "../../src/game/core/bannerRush";
import type { CardId } from "../../src/game/core/bannerRush/cards";
import { OPPONENTS } from "../../src/game/core/bannerRush/meta";
import type { AiTier, DeployInput, MatchConfig, MatchState } from "../../src/game/core/bannerRush/types";

export const DECKS = OPPONENTS.map((o) => o.deck);

export function finish(config: MatchConfig, side0?: (s: MatchState) => DeployInput | null) {
  const s = createMatch(config);
  const batch: DeployInput[] = [];
  while (s.phase !== 4 && s.tick < 6000) {
    batch.length = 0;
    const a = side0?.(s);
    if (a) batch.push(a);
    step(s, batch);
  }
  return s;
}

/**
 * Share of games tier `a` wins against `b` over `blocks` × 4 games. Each block
 * swaps both decks and sides, so neither a deck nor a side decides a result.
 */
export function duel(a: AiTier, b: AiTier, blocks: number, seed0: number) {
  let w = 0;
  for (let k = 0; k < blocks; k++) {
    const d1 = DECKS[k % 8],
      d2 = DECKS[(k * 5 + 3) % 8];
    const seed = seed0 + k * 7;
    const g = (x: AiTier, y: AiTier, n: number, da: readonly CardId[], db: readonly CardId[]) => finish({ seed: seed + n, decks: [da, db], ai: [x, y] }).winner;
    if (g(a, b, 0, d1, d2) === 0) w++;
    if (g(a, b, 1, d2, d1) === 0) w++;
    if (g(b, a, 2, d1, d2) === 1) w++;
    if (g(b, a, 3, d2, d1) === 1) w++;
  }
  return w / (blocks * 4);
}
