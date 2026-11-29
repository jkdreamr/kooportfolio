/**
 * The opponent ladder (meta.ts LADDER): a scripted casual player (bots.ts
 * casualBot) wins the first rungs and loses the last ones; Foresight brains
 * stay deterministic; ladder progress. Tier-vs-tier proofs are in
 * ladder.tiers.test.ts and ladder.top.test.ts.
 */
import { describe, expect, it } from "vitest";
import { createMatch, hashState, step } from "../../src/game/core/bannerRush";
import { BOTS, botMemory } from "../../src/game/core/bannerRush/bots";
import { STARTER_DECKS } from "../../src/game/core/bannerRush/cards";
import { controllers } from "../../src/game/core/bannerRush/controller";
import { applyLadder, freshProfile, LADDER, parseProfile, rungState } from "../../src/game/core/bannerRush/meta";
import { Recorder, runReplay } from "../../src/game/core/bannerRush/replay";
import { AI_TIERS, type MatchConfig } from "../../src/game/core/bannerRush/types";
import { DECKS, finish } from "./ladderSim";

describe("Banner Rush ladder: a casual player", () => {
  /** The casual bot with the Lawn Rush starter deck against rung `r`'s real deck, tier and modifiers. */
  function casual(r: number, games: number) {
    let w = 0;
    for (let k = 0; k < games; k++) {
      const rung = LADDER[r];
      const mem = botMemory(900 + k);
      const config: MatchConfig = { seed: 4000 + r * 97 + k, decks: [STARTER_DECKS.lawnRush.cards, rung.opponent.deck], ai: controllers({ kind: "inputs" }, { kind: "ai", tier: rung.tier }), modifiers: rung.modifiers };
      if (finish(config, (s) => BOTS.casual(s, 0, mem)).winner === 0) w++;
    }
    return w / games;
  }
  it("T-L9 wins the first rungs most of the time, loses more each rung without a cliff, rarely beats the last two", () => {
    const rates = LADDER.map((_, r) => casual(r, 16));
    console.info(`[T-L9] casual win rate by rung: ${rates.map((x) => `${(x * 100).toFixed(0)}%`).join(" ")}`);
    // A smooth curve, no cliff after rung 3 (measured 16,13,10,8,5,4,0,0 of
    // 16; it was 16,13,15,5,4,4,0,0): the first two most of the time, the
    // third more often than not, each rung no easier than the one below.
    for (const r of [0, 1]) expect(rates[r]).toBeGreaterThanOrEqual(0.7);
    expect(rates[2]).toBeGreaterThanOrEqual(0.55);
    expect(rates[0]).toBeGreaterThanOrEqual(0.9);
    for (let r = 1; r < rates.length; r++) expect(rates[r]).toBeLessThanOrEqual(rates[r - 1]);
    for (let r = 1; r < 6; r++) expect(rates[r - 1] - rates[r]).toBeLessThanOrEqual(0.25);
    for (const r of [6, 7]) expect(rates[r]).toBeLessThanOrEqual(0.15);
    // Harder going up: the top half wins less than the bottom half.
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    expect(sum(rates.slice(4))).toBeLessThan(sum(rates.slice(0, 4)) - 1.5);
  });
});

describe("Banner Rush ladder: determinism and meta", () => {
  it("T-L10 Foresight brains are deterministic and replay exactly", () => {
    const cfg: MatchConfig = { seed: 77, decks: [STARTER_DECKS.lawnRush.cards, DECKS[7]], ai: [null, "legend"] };
    const rec = new Recorder(cfg);
    const mem = botMemory(5);
    const live = createMatch(cfg);
    while (live.phase !== 4 && live.tick < 6000) {
      const a = BOTS.casual(live, 0, mem);
      if (a) rec.record(live.tick, a);
      step(live, a ? [a] : []);
    }
    expect(hashState(runReplay(rec.replay()))).toBe(hashState(live));
    const a = finish({ seed: 9, decks: [DECKS[6], DECKS[5]], ai: ["maxed", "legend"] });
    const b = finish({ seed: 9, decks: [DECKS[6], DECKS[5]], ai: ["maxed", "legend"] });
    expect(hashState(a)).toBe(hashState(b));
  });

  it("T-L11 eight rungs, one tier each in order; stat nudges only at the two ends", () => {
    expect(LADDER.map((r) => r.tier)).toEqual([...AI_TIERS]);
    LADDER.forEach((r, i) => {
      if (i === 0 || i === LADDER.length - 1) expect(r.modifiers.length).toBe(1);
      else expect(r.modifiers).toEqual([]);
    });
  });

  it("T-L12 a win on the highest rung unlocks the next; lower rungs and losses do not; progress persists and migrates", () => {
    let p = freshProfile();
    expect(rungState(p, 0)).toBe("open");
    expect(rungState(p, 1)).toBe("locked");
    expect(applyLadder(p, 0, false).profile).toBe(p);
    const w = applyLadder(p, 0, true);
    expect(w.unlocked?.index).toBe(1);
    p = w.profile;
    expect(rungState(p, 0)).toBe("beaten");
    expect(rungState(p, 1)).toBe("open");
    expect(applyLadder(p, 0, true).unlocked).toBeNull();
    expect(applyLadder(p, 5, true).profile).toBe(p);
    const back = parseProfile(JSON.stringify(p));
    expect([back.ladder, back.ladderBeaten]).toEqual([1, 1]);
    // An older profile with 450 Ribbons starts at the Captain's rung, the ones below beaten.
    const old = parseProfile(JSON.stringify({ ribbons: 450 }));
    expect(LADDER[old.ladder].tier).toBe("captain");
    expect(rungState(old, old.ladder - 1)).toBe("beaten");
    // The top rung stays the top rung.
    let q = { ...freshProfile(), ladder: LADDER.length - 1 };
    q = applyLadder(q, LADDER.length - 1, true).profile;
    expect(q.ladder).toBe(LADDER.length - 1);
    expect(parseProfile(JSON.stringify({ ladder: 99, ladderBeaten: -4 })).ladder).toBe(LADDER.length - 1);
  });
});
