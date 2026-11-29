/** Game creation, the formation at each snap, and the state hash. */
import { BLOCK0, DAILY_CLOCK, DAILY_START, EVENT_CAP, FIRST_DOWN, MAN0, QB, QUARTER_S, RUSH0, SAFETY, SAFETY_DEPTH, SLOTS, START_AFTER_SCORE, T1, TARGETS } from "./constants";
import { dealPlays, defaultPick, PLAYS } from "./plays";
import { deriveSeed, fnvInt, fnvView, FNV_OFFSET } from "./rng";
import type { GameState, Mode, Stats } from "./types";

export type GameOptions = {
  seed: number;
  rival?: number;
  mode?: Mode;
  /** QA/tests: start mid-game. */
  /** Versus: who has the first drive. */
  first?: 0 | 1;
  debug?: { down?: number; ballOn?: number; toGo?: number; quarter?: number; clock?: number; score?: [number, number] };
};

const newStats = (): Stats => ({ td: 0, picks: 0, attempts: 0, completions: 0, sacks: 0, dropbacks: 0, yards: 0, plays: 0, carries: 0, rushYards: 0, turnovers: 0, ticks: 0, kicks: 0, tickers: 0, firstOpenSum: 0, firstOpenN: 0 });

/** Alignment per slot: x, y offset from the line of scrimmage. */
const ALIGN_X = [14, 3.5, 9, 24.5, 16.5, 12, 16, 0, 0, 0, 0, 14, 12, 16];
const ALIGN_Y = [-4.5, -0.5, -1, -0.5, -5, -1, -1, 0, 0, 0, 0, SAFETY_DEPTH, 0.8, 0.8];
/** Inside direction per target (1–4). */
const SIDE = [0, 1, 1, -1, -1];
/** Starting cushion of each man defender (yards off its receiver). */
const MAN_CUSHION = [3, 2.5, 3, 4];

export function createGame(o: GameOptions): GameState {
  const mode = o.mode ?? "season";
  const n = SLOTS;
  const s: GameState = {
    seed: o.seed | 0,
    mode,
    rival: o.rival ?? 0,
    rng: new Int32Array([0, deriveSeed(o.seed, 0x5eed)]),
    phase: "presnap",
    score: new Int32Array(2),
    quarter: 1,
    clock: mode === "daily" ? DAILY_CLOCK : QUARTER_S,
    down: 1,
    toGo: FIRST_DOWN,
    los: mode === "daily" ? DAILY_START : START_AFTER_SCORE,
    playIndex: 0,
    kickNo: 0,
    deal: new Int8Array(3),
    pick: 1,
    x: new Float64Array(n),
    y: new Float64Array(n),
    vx: new Float64Array(n),
    vy: new Float64Array(n),
    state: new Uint8Array(n),
    timer: new Float64Array(n),
    anim: new Float64Array(n),
    ax: new Float64Array(n),
    ay: new Float64Array(n),
    route: new Int8Array(TARGETS + 1),
    side: new Int8Array(TARGETS + 1),
    t: 0,
    hold: 3,
    ball: new Float64Array(9),
    carrier: QB,
    ran: false,
    thrownTo: 0,
    perfect: false,
    boost: 0,
    selected: T1,
    stamina: 1,
    jukeUsed: false,
    jukeT: 0,
    jukeDir: 1,
    sinceThrow: 0,
    end: "none",
    spot: 0,
    stopped: false,
    firstOpen: -1,
    kick: null,
    kickYards: 0,
    rivalPoints: 0,
    rivalPlays: 0,
    rivalYards: 0,
    rivalSeconds: 0,
    tickerT: 0,
    nextStart: START_AFTER_SCORE,
    endAfterTicker: false,
    tieWon: null,
    stats: newStats(),
    events: new Int32Array(EVENT_CAP),
    eventCount: 0,
    boardRev: 0,
    poss: o.first ?? 0,
    drive: 0,
    defStamina: 1,
    defLunge: 0,
    defDown: 0,
    presnapT: 0,
  };
  const d = o.debug;
  if (d) {
    if (d.ballOn !== undefined) s.los = d.ballOn;
    if (d.down !== undefined) s.down = d.down;
    s.toGo = d.toGo ?? Math.min(FIRST_DOWN, 100 - s.los);
    if (d.quarter !== undefined) s.quarter = d.quarter;
    if (d.clock !== undefined) s.clock = d.clock;
    if (d.score) {
      s.score[0] = d.score[0];
      s.score[1] = d.score[1];
    }
  }
  formation(s);
  return s;
}

/** Lines everyone up for the next snap and deals the play cards. */
export function formation(s: GameState) {
  s.playIndex++;
  s.rng[0] = deriveSeed(s.seed, s.playIndex);
  dealPlays(s.rng, 0, s.deal);
  s.pick = defaultPick(s.toGo);
  const L = s.los;
  for (let i = 0; i < SLOTS; i++) {
    s.ax[i] = ALIGN_X[i];
    s.ay[i] = L + ALIGN_Y[i];
    s.vx[i] = s.vy[i] = 0;
    s.state[i] = 0;
    s.timer[i] = 0;
    s.anim[i] = 0;
  }
  for (let i = 1; i <= TARGETS; i++) {
    s.side[i] = SIDE[i];
    const m = MAN0 + i - 1;
    s.ax[m] = ALIGN_X[i] + SIDE[i] * 0.8;
    s.ay[m] = L + ALIGN_Y[i] + MAN_CUSHION[i - 1];
  }
  // Near the goal the safety plays in the end zone, never behind the end line.
  s.ay[SAFETY] = Math.min(L + SAFETY_DEPTH, 107);
  for (let i = 0; i < SLOTS; i++) {
    s.ay[i] = Math.min(108, s.ay[i]);
    s.x[i] = s.ax[i];
    s.y[i] = s.ay[i];
  }
  setRoutes(s);
  s.t = 0;
  s.carrier = QB;
  s.ran = false;
  s.thrownTo = 0;
  s.perfect = false;
  s.boost = 0;
  s.stamina = 1;
  s.jukeUsed = false;
  s.jukeT = 0;
  s.sinceThrow = 0;
  s.end = "none";
  s.stopped = false;
  s.firstOpen = -1;
  s.ball[0] = s.x[QB];
  s.ball[1] = s.y[QB];
  s.ball[2] = 1;
  s.phase = s.down === 4 ? "fourth" : "presnap";
  s.boardRev++;
  if (s.mode === "versus") {
    s.presnapT = 0;
    s.defLunge = s.defDown = 0;
    s.defStamina = 1;
  }
}

/** Applies the picked concept's routes. */
export function setRoutes(s: GameState) {
  const c = PLAYS[s.deal[s.pick]];
  for (let i = 1; i <= TARGETS; i++) s.route[i] = c.routes[i - 1];
}

export { BLOCK0, MAN0, RUSH0, SAFETY };

/** FNV hash of everything that defines the game (replays must match it). */
export function hashGame(s: GameState): number {
  let h = FNV_OFFSET;
  h = fnvView(s.x, h);
  h = fnvView(s.y, h);
  h = fnvView(s.score, h);
  h = fnvView(s.rng, h);
  h = fnvInt(s.quarter, h);
  h = fnvInt(Math.round(s.clock * 1000), h);
  h = fnvInt(s.down, h);
  h = fnvInt(Math.round(s.los * 1000), h);
  h = fnvInt(s.playIndex, h);
  if (s.mode === "versus") {
    h = fnvInt(s.poss, h);
    h = fnvInt(s.drive, h);
  }
  return h >>> 0;
}
