/**
 * Downs, clock, scoring, the 4th-down choice, punts, the simulated rival
 * drive and the kick hand-off. Pure; called by `step` when a play is dead.
 */
import {
  DAILY_START,
  FG_EXTRA,
  FG_MAX,
  FG_P,
  FIRST_DOWN,
  PAT_YARDS,
  PUNT_NET,
  PUNT_SPREAD,
  QUARTERS,
  QUARTER_S,
  RIVAL_S_MAX,
  RIVAL_S_MIN,
  RUNOFF_S,
  START_AFTER_SCORE,
  TD_BASE,
  TD_PER_YARD,
  TIE_YARDS,
  VS_DRIVES,
  VS_OT_ROUNDS,
  VS_OT_START,
  VS_START,
} from "./constants";
import { draw } from "./rng";
import { RIVALS } from "./season";
import { formation } from "./state";
import { emit } from "./throw";
import { EV_FIRST_DOWN, EV_KICK_GOOD, EV_KICK_MISS, EV_OVER, EV_QUARTER, EV_RIVAL_SCORE, EV_SAFETY, EV_TURNOVER, type GameState, type KickKind, type KickResult } from "./types";

/** Field-goal distance from the line of scrimmage. */
export const fgYards = (los: number) => Math.round(100 - los + FG_EXTRA);
export type FourthOptions = { go: true; fieldGoal: number | null; punt: true };
export function fourthDownOptions(s: GameState): FourthOptions {
  const y = fgYards(s.los);
  return { go: true, fieldGoal: y <= FG_MAX ? y : null, punt: true };
}

/** Starts a new series for us at `los`. */
export function newSeries(s: GameState, los: number) {
  s.los = Math.max(1, Math.min(99, los));
  s.down = 1;
  s.toGo = Math.min(FIRST_DOWN, 100 - s.los);
  formation(s);
}

/** Settles a dead play: score, downs, clock, then the next snap / kick / rival drive. */
export function settle(s: GameState) {
  const st = s.stats;
  st.plays++;
  if (s.mode === "versus") return settleVersus(s);
  if (s.mode !== "tutorial" && !s.stopped) s.clock = Math.max(0, s.clock - RUNOFF_S);
  s.boardRev++;
  switch (s.end) {
    case "td":
      s.score[0] += 6;
      st.td++;
      st.yards += 100 - s.los;
      if (s.ran) st.rushYards += 100 - s.los;
      return askKick(s, "pat", PAT_YARDS);
    case "safety":
      s.score[1] += 2;
      st.yards += -s.los;
      emit(s, EV_SAFETY);
      return possessionChange(s, 35, false);
    case "pick":
      st.picks++;
      st.turnovers++;
      emit(s, EV_TURNOVER);
      return possessionChange(s, 100 - s.spot, false);
  }
  const gain = s.spot - s.los;
  st.yards += gain;
  if (s.ran) st.rushYards += gain;
  const first = s.spot >= s.los + s.toGo;
  s.los = Math.max(1, Math.min(99, s.spot));
  if (first) {
    s.down = 1;
    s.toGo = Math.min(FIRST_DOWN, 100 - s.los);
    emit(s, EV_FIRST_DOWN);
  } else {
    s.down++;
    s.toGo = Math.max(1, s.toGo - gain);
    if (s.down > 4) {
      st.turnovers++;
      emit(s, EV_TURNOVER);
      return possessionChange(s, 100 - s.los, false);
    }
  }
  if (clockOut(s)) return;
  formation(s);
}

/**
 * Local versus: no clock, no punts, no rival ticker. A touchdown is 7 (the
 * extra point is automatic), a safety 2 to the defence; a touchdown, an
 * interception, downs, a safety or a field-goal attempt ends the drive.
 */
function settleVersus(s: GameState) {
  const st = s.stats;
  s.boardRev++;
  if (s.end === "td") {
    s.score[s.poss] += 7;
    st.td++;
    return endDrive(s);
  }
  if (s.end === "safety") {
    s.score[1 - s.poss] += 2;
    emit(s, EV_SAFETY);
    return endDrive(s);
  }
  if (s.end === "pick") {
    st.picks++;
    emit(s, EV_TURNOVER);
    return endDrive(s);
  }
  const gain = s.spot - s.los;
  st.yards += gain;
  const first = s.spot >= s.los + s.toGo;
  s.los = Math.max(1, Math.min(99, s.spot));
  if (first) {
    s.down = 1;
    s.toGo = Math.min(FIRST_DOWN, 100 - s.los);
    emit(s, EV_FIRST_DOWN);
  } else {
    s.down++;
    s.toGo = Math.max(1, s.toGo - gain);
    if (s.down > 4) {
      emit(s, EV_TURNOVER);
      return endDrive(s);
    }
  }
  formation(s);
}

/** Versus: the other player's drive, or full time (after each full round once regulation is over). */
export function endDrive(s: GameState) {
  s.drive++;
  s.poss = (s.poss ^ 1) as 0 | 1;
  s.boardRev++;
  const reg = 2 * VS_DRIVES;
  if (s.drive >= reg && s.drive % 2 === 0 && (s.score[0] !== s.score[1] || s.drive >= reg + 2 * VS_OT_ROUNDS)) {
    s.phase = "over";
    emit(s, EV_OVER);
    return;
  }
  newSeries(s, s.drive < reg ? VS_START : VS_OT_START);
}

/** Handles a quarter running out. True when play does not continue with a snap. */
function clockOut(s: GameState): boolean {
  if (s.mode === "tutorial" || s.mode === "versus" || s.clock > 0) return false;
  if (s.mode === "season" && s.quarter < QUARTERS) {
    s.quarter++;
    s.clock = QUARTER_S;
    emit(s, EV_QUARTER);
    return false;
  }
  fullTime(s);
  return true;
}

function fullTime(s: GameState) {
  if (s.mode === "season" && s.score[0] === s.score[1] && s.tieWon === null) {
    askKick(s, "tie", TIE_YARDS);
    return;
  }
  s.phase = "over";
  s.boardRev++;
  emit(s, EV_OVER);
}

function askKick(s: GameState, kind: KickKind, yards: number) {
  s.kick = kind;
  s.kickYards = yards;
  s.phase = "kick";
  s.boardRev++;
}

/** The kick the view hands to the 3D kicker: stadiumChallenge.attemptFor(seed, rung, kickNo, yards). */
export function kickSpec(s: GameState) {
  const kind = s.kick ?? "pat";
  // The PAT is rung 0: middle hash, no wind, no clocks. Field goals use the
  // quarter's rung so the snap/swing clocks and wind apply.
  const rung = kind === "pat" ? 0 : kind === "tie" ? 8 : 3 + s.quarter;
  return { kind, yards: s.kickYards, rung, kickNo: s.kickNo, seed: s.seed };
}

/** The kick's result comes back from the 3D kicker (or a bot). */
export function applyKick(s: GameState, result: KickResult) {
  if (s.phase !== "kick" || !s.kick) return;
  const good = result === "Good";
  const kind = s.kick;
  s.kick = null;
  s.kickNo++;
  s.stats.kicks++;
  emit(s, good ? EV_KICK_GOOD : EV_KICK_MISS);
  s.boardRev++;
  if (s.mode === "versus") {
    if (good) s.score[s.poss] += kind === "pat" ? 1 : 3;
    return endDrive(s);
  }
  if (kind === "tie") {
    s.tieWon = good;
    if (good) s.score[0] += 3;
    s.phase = "over";
    emit(s, EV_OVER);
    return;
  }
  if (kind === "pat") {
    if (good) s.score[0] += 1;
    if (s.mode === "tutorial") {
      s.phase = "over";
      emit(s, EV_OVER);
      return;
    }
    return possessionChange(s, START_AFTER_SCORE, true);
  }
  if (good) s.score[0] += 3;
  possessionChange(s, good ? START_AFTER_SCORE : 100 - s.los, good);
}

/** Punts: the rival starts PUNT_NET ± PUNT_SPREAD beyond the line (touchback at 20). */
export function punt(s: GameState) {
  const land = s.los + PUNT_NET + (draw(s.rng, 1) * 2 - 1) * PUNT_SPREAD;
  possessionChange(s, land >= 100 ? 20 : Math.max(1, 100 - land), false);
}

/** The ball goes to the rival at `startYard` (from their goal). Daily keeps the ball. */
function possessionChange(s: GameState, startYard: number, weScored: boolean) {
  if (clockOut(s)) return;
  if (s.mode === "daily") return newSeries(s, DAILY_START);
  if (s.mode === "tutorial") {
    s.phase = "over";
    return;
  }
  simulateDrive(s, Math.max(1, Math.min(99, Math.round(startYard))), weScored);
}

/**
 * The rival's drive, from one seeded draw against the table (plus draws for
 * its length): never played out, shown as a ticker. A drive that would run
 * past the end of Q4 ends the game.
 */
export function simulateDrive(s: GameState, startYard: number, _weScored = false) {
  const rv = RIVALS[s.rival];
  const r = draw(s.rng, 1);
  const pTD = rv.off * (TD_BASE + TD_PER_YARD * startYard),
    pFG = rv.off * FG_P;
  const points = r < pTD ? 7 : r < pTD + pFG ? 3 : 0;
  const seconds = RIVAL_S_MIN + draw(s.rng, 1) * (RIVAL_S_MAX - RIVAL_S_MIN);
  const extra = draw(s.rng, 1);
  const yards = points === 7 ? 100 - startYard : points === 3 ? Math.max(0, 100 - startYard - Math.round(15 + extra * 18)) : Math.round(extra * 30);
  s.rivalPoints = points;
  s.rivalYards = yards;
  s.rivalPlays = 2 + Math.round(yards / 7);
  s.rivalSeconds = seconds;
  s.nextStart = points ? START_AFTER_SCORE : 18 + Math.floor(draw(s.rng, 1) * 18);
  s.tickerT = 0;
  s.stats.tickers++;
  // The clock runs through the drive.
  s.endAfterTicker = false;
  let left = seconds;
  while (left > 0) {
    if (s.clock > left) {
      s.clock -= left;
      left = 0;
    } else if (s.quarter < QUARTERS) {
      left -= s.clock;
      s.quarter++;
      s.clock = QUARTER_S;
    } else {
      s.clock = 0;
      left = 0;
      s.endAfterTicker = true;
    }
  }
  s.phase = "rival";
  s.boardRev++;
}

/** The ticker is done (or skipped): score it, then our ball or full time. */
export function endTicker(s: GameState) {
  if (s.rivalPoints) {
    s.score[1] += s.rivalPoints;
    emit(s, EV_RIVAL_SCORE);
  }
  s.boardRev++;
  if (s.endAfterTicker) return fullTime(s);
  newSeries(s, s.nextStart);
}
