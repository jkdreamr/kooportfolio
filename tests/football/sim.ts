import { applyKick, botInput, botMemory, createGame, kickSpec, KICK_NOISE, newInput, step, type BotName, type GameState, type KickResult, type Mode } from "../../src/game/core/football";
import { attemptFor, perfectTimes, resolveAttempt } from "../../src/game/core/stadiumChallenge";

/** Resolves a pending kick the way the 3D kicker would, with lock noise σ = `ms`. */
export function botKick(s: GameState, ms: number, r: () => number): KickResult {
  const k = kickSpec(s);
  const a = attemptFor(k.seed, k.rung, k.kickNo, k.yards);
  const t = perfectTimes(a);
  const e = () => (Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r()) * ms) / 1000;
  return resolveAttempt(a, Math.max(0, t.powerT + e()), Math.max(0, t.aimT + e())).result as KickResult;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SimGame = { s: GameState; won: boolean; us: number; them: number; seconds: number; userPlays: number };

export function playGame(bot: BotName, rival: number, seed: number, mode: Mode = "season", onTick?: (s: GameState) => void): SimGame {
  const s = createGame({ seed, rival, mode });
  const m = botMemory(seed);
  const input = newInput();
  const r = rng(seed * 31 + 7);
  for (let n = 0; n < 200_000 && s.phase !== "over"; n++) {
    if (s.phase === "kick") {
      applyKick(s, botKick(s, KICK_NOISE[bot], r));
      continue;
    }
    step(s, botInput(bot, s, m, input));
    onTick?.(s);
  }
  const st = s.stats;
  // Real time: ticks + ~4 s per play between snaps + 8 s per kick + the tickers.
  const seconds = st.ticks / 60 + 4 * st.plays + 8 * st.kicks + 2.5 * st.tickers;
  return { s, won: s.score[0] > s.score[1], us: s.score[0], them: s.score[1], seconds, userPlays: st.plays };
}
