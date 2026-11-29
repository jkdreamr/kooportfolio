/**
 * Lantern League (arcade football): every tuning constant. Units are yards
 * and seconds. The field runs x ∈ [0, FIELD_W] across and y ∈ [-10, 110]
 * up the screen: 0 is our goal line, 100 theirs. The bots in
 * tests/football/tuning.test.ts set these numbers; tune only here and in
 * the rival table (season.ts).
 */
export const RULES_VERSION = 1;
export const DT = 1 / 60;

/* field */
export const FIELD_W = 28;
export const MID_X = FIELD_W / 2;
export const END_ZONE = 10;

/* entities: slot indices */
export const QB = 0;
/** Targets 1–4 (keys 1–4): left wideout, slot, right wideout, back. */
export const T1 = 1;
export const TARGETS = 4;
export const BLOCK0 = 5;
/** Man defender for target i is MAN0 + i - 1. */
export const MAN0 = 7;
export const SAFETY = 11;
export const RUSH0 = 12;
export const SLOTS = 14;

/* movement (yd/s) */
export const ROUTE_SPEED = 7.2;
export const CORNER_SLOW = 0.15;
export const CORNER_DROP = 0.15;
export const SETTLE_SPEED = 1.1;
export const QB_SPEED = 5;
export const QB_SPRINT = 7;
export const STAMINA_S = 2.5;
export const CARRIER_SPEED = 7;
export const CARRIER_SPRINT = 8.2;
export const QB_RUN = 6;
export const QB_RUN_SPRINT = 7.2;
export const RUSH_SPEED = 6.8;
export const PURSUIT_SPEED = 8.0;
export const SAFETY_SPEED = 6.2;
export const SAFETY_DEPTH = 14;
export const CUSHION = 2.6;
/** Half-width of the pocket the blockers protect. */
export const POCKET_W = 3.5;

/* throw */
export const GRAVITY = 10.7;
export const RELEASE_Z = 2;
export const CATCH_Z = 1.5;
export const MAX_RANGE = 46;
export const flightTime = (d: number) => 0.45 + d / 24;
export const PERFECT_BAND = 0.06;
export const TARGET_BAND = 0.15;
export const AUTO_TAP_MS = 120;
export const POWER_FILL_S = 0.9;
export const MAGNET = 4;
export const MAGNET_HARD = 2.5;
export const SCATTER_D = 0.02;
export const SCATTER_PRESSURE = 1.5;
export const SCATTER_RUN = 1.0;
export const PERFECT_SCATTER = 0.5;
export const PRESSURE_R = 2;
export const TIP_R = 1;
export const TIP_Z = 2.3;
/** Tips only happen in this first part of a flight (at the line). */
export const TIP_WINDOW = 0.35;
export const CATCH_R = 1.6;
export const PERFECT_CATCH = 0.5;
export const PICK_R = 1.2;
export const PICK_NO_RECEIVER = 0.55;
export const PICK_K = 0.6;
export const BREAKUP_K = 0.7;
export const OPEN_SAFE = 1.5;
export const BREAK_R = 12;
export const PERFECT_BOOST_S = 1;
export const PERFECT_BOOST = 1.1;

/* tackles */
export const TACKLE_R = 0.9;
export const JUKE_S = 0.25;
export const JUKE_YD = 1.5;
export const JUKE_BREAK = 0.6;
export const BREAK_TACKLE = 0.12;
export const STUN_S = 0.6;
export const DIVE_YD = 2;

/* drive and clock */
export const QUARTERS = 4;
export const QUARTER_S = 45;
export const RUNOFF_S = 1.5;
export const FIRST_DOWN = 10;
export const PAT_YARDS = 33;
export const TIE_YARDS = 42;
export const FG_MAX = 56;
export const FG_EXTRA = 17;
export const PUNT_NET = 38;
export const PUNT_SPREAD = 6;
export const START_AFTER_SCORE = 25;
export const DAILY_CLOCK = 75;
export const DAILY_START = 25;
/** Rival drive: seconds used, and the ticker's length. */
export const RIVAL_S_MIN = 8;
export const RIVAL_S_MAX = 16;
export const TICKER_S = 2.5;
/** Rival drive table: pTD = off·(TD_BASE + TD_PER_YARD·startYard), pFG = off·FG_P. */
export const TD_BASE = 0.3;
export const TD_PER_YARD = 0.004;
export const FG_P = 0.18;
/** Tutorial: defenders run at this fraction and never tackle. */
export const TUTORIAL_DEF = 0.55;

/* local versus (two players, one keyboard): drives each, the human safety */
/** Drives per player before full time; overtime rounds after that, a draw after OT_ROUNDS. */
export const VS_DRIVES = 3;
export const VS_OT_ROUNDS = 3;
export const VS_START = 25;
export const VS_OT_START = 75;
/** The scripted defence both players face (a RIVALS row). */
export const VS_RIVAL = 2;
/** The safety: speed (yd/s), sprint ×, lunge length, wider tackle radius during it, then down. */
export const VS_SAFETY_SPEED = 6.4;
export const VS_SPRINT = 1.2;
export const VS_LUNGE_YD = 2.5;
export const VS_LUNGE_S = 0.25;
export const VS_LUNGE_R = 1.4;
export const VS_LUNGE_DOWN_S = 0.8;
/** Pre-snap: the safety lines up this deep past the line; the offence must snap within this. */
export const VS_BOX_MIN = 5;
export const VS_BOX_MAX = 30;
export const VS_SNAP_S = 15;

/** The event buffer's fixed size. */
export const EVENT_CAP = 32;
