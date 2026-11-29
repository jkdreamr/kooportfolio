/** Lantern League types. No three, React, DOM, Date or Math.random here. */

export type Phase =
  /** Choosing a play; the snap starts LIVE. */
  | "presnap"
  /** 4th down: go / field goal / punt. */
  | "fourth"
  /** Ball snapped, QB holds it. */
  | "live"
  /** Ball in the air. */
  | "air"
  /** A runner has the ball (receiver after the catch, or a scrambling QB). */
  | "run"
  /** The play is over; `advance` settles it. */
  | "dead"
  /** Waiting for the 3D kick (PAT, field goal, tie-break). */
  | "kick"
  /** The rival's simulated drive, shown as a ticker. */
  | "rival"
  /** Full time. */
  | "over";

export type Mode = "season" | "daily" | "tutorial" | "versus";
export type KickKind = "pat" | "fg" | "tie";
export type KickResult = "Good" | "Wide left" | "Wide right" | "Short" | "Doink" | "Blocked";

/** How a play ended, for the board and the stats. */
export type PlayEnd = "none" | "tackle" | "out" | "incomplete" | "pick" | "td" | "sack" | "safety" | "dive";

export type Rival = {
  id: string;
  name: string;
  /** Man coverage lag behind the receiver (s). */
  lag: number;
  /** Defender speed as a multiple of the route speed. */
  speed: number;
  /** Reaction to the throw (s). */
  react: number;
  /** Ball-hawk factor in the interception odds. */
  hawk: number;
  /** Pocket hold (s) before the rushers get free. */
  hold: number;
  /** Rival offence strength in the simulated drive table. */
  off: number;
};

/** One tick of input. Reused by the caller; `step` never keeps it. */
export type TickInput = {
  /** −1 … 1 each (QB move, runner steer and trim). */
  moveX: number;
  moveY: number;
  sprint: boolean;
  /** Presnap: snap now. Fourth: confirm. Rival: skip the ticker. */
  snap: boolean;
  /** Presnap: choose dealt play 0–2 (−1 = no change). Fourth: 1 go, 2 field goal, 3 punt. */
  pick: number;
  /** −2 = no throw; −1 = free throw at (throwX, throwY); 1–4 = targeted throw. */
  throwTarget: number;
  throwX: number;
  throwY: number;
  /** 0–1, or −1 for auto power (a tap, or a click on a receiver). */
  throwPower: number;
  /** 0 none, 1 juke, 2 dive. */
  action: number;
  /** Selected receiver for the HUD ring and the power notch (1–4; 0 = keep). */
  select: number;
};

export const newInput = (): TickInput => ({ moveX: 0, moveY: 0, sprint: false, snap: false, pick: -1, throwTarget: -2, throwX: 0, throwY: 0, throwPower: -1, action: 0, select: 0 });
export function clearInput(i: TickInput): TickInput {
  i.moveX = i.moveY = 0;
  i.sprint = i.snap = false;
  i.pick = -1;
  i.throwTarget = -2;
  i.throwX = i.throwY = 0;
  i.throwPower = -1;
  i.action = 0;
  i.select = 0;
  return i;
}

/* events (a fixed ring of codes, read by the view after each tick) */
export const EV_SNAP = 1;
export const EV_THROW = 2;
export const EV_CATCH = 3;
export const EV_INCOMPLETE = 4;
export const EV_PICK = 5;
export const EV_TACKLE = 6;
export const EV_BROKEN = 7;
export const EV_JUKE = 8;
export const EV_TD = 9;
export const EV_SACK = 10;
export const EV_OUT = 11;
export const EV_FIRST_DOWN = 12;
export const EV_TURNOVER = 13;
export const EV_PERFECT = 14;
export const EV_TIP = 15;
export const EV_QUARTER = 16;
export const EV_RIVAL_SCORE = 17;
export const EV_SAFETY = 18;
export const EV_DIVE = 19;
export const EV_KICK_GOOD = 20;
export const EV_KICK_MISS = 21;
export const EV_OVER = 22;

export type Stats = {
  td: number;
  picks: number;
  attempts: number;
  completions: number;
  sacks: number;
  dropbacks: number;
  yards: number;
  plays: number;
  carries: number;
  rushYards: number;
  turnovers: number;
  /** Ticks simulated (live time ÷ DT), for the real-time estimate. */
  ticks: number;
  kicks: number;
  tickers: number;
  firstOpenSum: number;
  firstOpenN: number;
};

export type GameState = {
  seed: number;
  mode: Mode;
  rival: number;
  /** Seeded streams: 0 = the current play, 1 = the game (drives, punts). */
  rng: Int32Array;
  phase: Phase;
  score: Int32Array; // [us, them]
  quarter: number;
  /** Seconds left in the quarter. */
  clock: number;
  down: number;
  toGo: number;
  /** Line of scrimmage, yards from our goal line. */
  los: number;
  playIndex: number;
  kickNo: number;
  /** The three dealt concepts (indices into PLAYS) and the pick. */
  deal: Int8Array;
  pick: number;
  /* entity SoA */
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  /** Per slot: 0 normal, 1 stunned (broken tackle), 2 down. */
  state: Uint8Array;
  timer: Float64Array;
  anim: Float64Array;
  /** Alignment of each slot at the snap. */
  ax: Float64Array;
  ay: Float64Array;
  /** Route per target (1–4), index into ROUTES; side ±1 (inside direction). */
  route: Int8Array;
  side: Int8Array;
  /** Seconds since the snap. */
  t: number;
  /** Pocket hold for this play (s). */
  hold: number;
  /** Ball: ground position, height, release point, landing point, flight. */
  ball: Float64Array; // [x, y, z, x0, y0, x1, y1, t, T]
  /** Slot holding the ball (−1 in the air). */
  carrier: number;
  /** The QB crossed the line this play (a scramble). */
  ran: boolean;
  /** Receiver the throw went to (1–4, 0 free). */
  thrownTo: number;
  perfect: boolean;
  boost: number;
  selected: number;
  stamina: number;
  jukeUsed: boolean;
  jukeT: number;
  jukeDir: number;
  /** Seconds since the throw (defender reactions). */
  sinceThrow: number;
  end: PlayEnd;
  /** Where the ball was downed (y). */
  spot: number;
  /** Did the clock stop on this play (incomplete, out, score)? */
  stopped: boolean;
  /** First time a target was open by OPEN_SAFE this play (s), or −1. */
  firstOpen: number;
  /* pending kick */
  kick: KickKind | null;
  kickYards: number;
  /* the rival drive, for the ticker */
  rivalPoints: number;
  rivalPlays: number;
  rivalYards: number;
  rivalSeconds: number;
  tickerT: number;
  /** Where our next possession starts. */
  nextStart: number;
  /** Ends the game after the ticker (the rival ran out the clock). */
  endAfterTicker: boolean;
  /** Won the tie-break kick (null until then). */
  tieWon: boolean | null;
  stats: Stats;
  /* events */
  events: Int32Array;
  eventCount: number;
  /** Bumped whenever something the board shows changes. */
  boardRev: number;
  /* local versus only (never hashed outside versus) */
  /** Which player has the ball: score[poss] is theirs. */
  poss: 0 | 1;
  /** Completed drives. */
  drive: number;
  /** The human safety: sprint stamina, lunge and down timers (s). */
  defStamina: number;
  defLunge: number;
  defDown: number;
  /** Seconds in pre-snap (versus auto-snaps). */
  presnapT: number;
};
