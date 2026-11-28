import { describe, expect, it } from "vitest";
import { applyKick, botInput, botMemory, createGame, hashGame, KICK_NOISE, newInput, quantise, Recorder, runReplay, step } from "../../src/game/core/football";
import { botKick } from "./sim";

describe("replays", () => {
  it("a recorded bot game replays to the same hash and score", () => {
    const options = { seed: 31, rival: 2 };
    const s = createGame(options);
    const rec = new Recorder(options);
    const m = botMemory(31);
    const input = newInput();
    let r = 5;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 200_000 && s.phase !== "over"; n++) {
      if (s.phase === "kick") {
        const result = botKick(s, KICK_NOISE.openMan, rnd);
        rec.kick(result);
        applyKick(s, result);
        continue;
      }
      quantise(botInput("openMan", s, m, input));
      rec.input(input);
      step(s, input);
    }
    expect(s.phase).toBe("over");
    const a = runReplay(rec.replay),
      b = runReplay(rec.replay);
    expect(hashGame(a)).toBe(hashGame(s));
    expect(hashGame(b)).toBe(hashGame(a));
    expect(Array.from(a.score)).toEqual(Array.from(s.score));
    // Run-length encoding keeps it small.
    expect(rec.replay.ticks.length).toBeLessThan(s.stats.ticks);
  });
});
