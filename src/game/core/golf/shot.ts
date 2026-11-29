/**
 * The swing (PLAN_GOLF §4.2, §4.3): the three-press meter evaluated from
 * event time stamps (never frames), and the launch it produces from the
 * club, shot type, shape, lie and the presses. Pure.
 */
import { CLUB, SHOT_TYPES, launchSpeed, type Club } from "./clubs";
import { stimpDecel } from "./ground";
import type { ClubId, CourseTuning, Launch, Lie, ShotInput, ShotType, Surface } from "./types";

const DEG = Math.PI / 180;

/* ------------------------------------------------------------- meter */
export type MeterPhase = "idle" | "up" | "down" | "done";
export type Meter = {
  readonly phase: MeterPhase;
  /** Seconds for 0 → 100% (1.0 standard, 1.4 relaxed). */
  readonly period: number;
  /** Contact window in ms at standard speed (0 for a putt). */
  readonly window: number;
  readonly putt: boolean;
  readonly t0: number;
  readonly t2: number;
  readonly power: number;
  readonly contact: number;
  /** Press 3 never came (contact forced to +1.6). */
  readonly missed: boolean;
};
export const OVERSWING = 1.1;
/** How far past the contact line the bar returns. */
export const PAST = 0.15;
export const NO_PRESS_CONTACT = 1.6;

export const idleMeter = (period: number, window: number, putt: boolean): Meter => ({
  phase: "idle",
  period,
  window,
  putt,
  t0: 0,
  t2: 0,
  power: 0,
  contact: 0,
  missed: false,
});

/** Bar position (0 = contact line, 1 = 100%) at time t (ms). */
export function meterValue(m: Meter, t: number): number {
  const T = m.period * 1000;
  if (m.phase === "idle") return 0;
  if (m.phase === "up") return Math.min(m.putt ? 1 : OVERSWING, (t - m.t0) / T);
  const v = m.power - (t - m.t2) / T;
  return m.phase === "done" ? (m.putt ? m.power : v) : Math.max(-PAST, v);
}

/** Advances a live meter to time t: the bar turns at the top and gives up
 * waiting for press 3 once it is 15% past the line. */
export function meterTick(m: Meter, t: number): Meter {
  const T = m.period * 1000;
  if (m.phase === "up") {
    const top = m.putt ? 1 : OVERSWING;
    if (t - m.t0 >= top * T) {
      const t2 = m.t0 + top * T;
      if (m.putt) return { ...m, phase: "done", power: top, t2, contact: 0 };
      return meterTick({ ...m, phase: "down", power: top, t2 }, t);
    }
  } else if (m.phase === "down") {
    const tc = m.t2 + m.power * T;
    if (t >= tc + PAST * T) return { ...m, phase: "done", contact: NO_PRESS_CONTACT, missed: true };
  }
  return m;
}

/** A press at time t (ms): start, set power, then set contact. */
export function meterPress(m: Meter, t: number): Meter {
  if (m.phase === "idle") return { ...m, phase: "up", t0: t };
  const live = meterTick(m, t);
  if (live.phase === "up") {
    const power = Math.max(0.02, (t - m.t0) / (m.period * 1000));
    if (m.putt) return { ...live, phase: "done", power, t2: t, contact: 0 };
    return { ...live, phase: "down", power, t2: t };
  }
  if (live.phase === "down") {
    const tc = live.t2 + live.power * live.period * 1000;
    // Window in bar time: a relaxed bar gives the same fraction of its sweep.
    const window = live.window * live.period * (live.power > 1.0001 ? 0.6 : 1);
    return { ...live, phase: "done", contact: (t - tc) / window };
  }
  return live;
}

/** Esc or Back before press 2 puts the club down (no stroke); after
 * press 2 the shot is committed and cancel does nothing. */
export const meterCancel = (m: Meter): Meter => (m.phase === "up" || m.phase === "idle" ? idleMeter(m.period, m.window, m.putt) : m);

/** The time stamp a press must have to hit a given contact (QA and bots). */
export function contactTime(m: Meter, contact: number) {
  const tc = m.t2 + m.power * m.period * 1000;
  return tc + contact * m.window * m.period * (m.power > 1.0001 ? 0.6 : 1);
}

/* -------------------------------------------------------------- lie */
/** Window multiplier for a lie (§4.2). */
export function windowFactor(lie: Lie, club: ClubId, greenside: boolean) {
  const s = lie.surface;
  if (s === "tee") return 1.1;
  if (s === "fairway" || s === "fringe" || s === "green") return 1;
  if (s === "firstCut") return 0.95;
  if (s === "rough" || s === "path" || s === "rock" || s === "penalty") return 0.8;
  if (s === "deep") return 0.6;
  if (s === "bunker") return greenside && (club === "SW" || club === "LW") ? 0.9 : 0.7;
  return 1;
}

export const isWedge = (club: ClubId) => club === "PW" || club === "GW" || club === "SW" || club === "LW";
const LONG: readonly ClubId[] = ["D", "3W", "H"];
/** Clubs the lie allows (§4.3): putter only on the green; no long clubs
 * from deep rough; no woods from a bunker. */
export function clubAllowed(club: ClubId, lie: Lie) {
  const s = lie.surface;
  if (s === "green") return club === "P";
  if (club === "P") return s === "fringe" || s === "fairway" || s === "firstCut";
  if (s === "deep" && LONG.includes(club)) return false;
  if (s === "bunker" && (club === "D" || club === "3W" || club === "H")) return false;
  return true;
}
export function typesFor(club: ClubId): readonly ShotType[] {
  return CLUB[club].types;
}

/** Distance and spin factors from the lie (§4.3). `scatter` ∈ [−1, 1]. */
export function lieFactors(lie: Lie, club: ClubId, tuning: CourseTuning, greenside: boolean, scatter: number) {
  const s: Surface = lie.surface;
  let dist = 1,
    spin = 1;
  if (s === "firstCut") {
    dist = 0.97;
    spin = 0.85;
  } else if (s === "rough" || s === "path" || s === "rock" || s === "penalty") {
    dist = tuning.roughDistance * (1 + 0.04 * scatter);
    spin = 0.5;
  } else if (s === "deep") {
    dist = 0.72 * (1 + 0.04 * scatter);
    spin = 0.3;
  } else if (s === "bunker") {
    dist = greenside ? (club === "SW" || club === "LW" ? 0.95 : 0.6) : isWedge(club) || club.endsWith("i") ? 0.85 : 0.6;
    spin = greenside ? 0.7 : 0.8;
    if (lie.plugged) dist *= 0.7;
  }
  if (club === "D" && s !== "tee") dist *= 0.92;
  return { dist, spin };
}

/* ------------------------------------------------------------ launch */
/** Carry fraction of the type's full shot for a meter power. */
export const carryFraction = (power: number) => (power <= 1 ? Math.max(0, power) : 1 + (power - 1) * 0.4);

export type LaunchContext = {
  tuning: CourseTuning;
  lie: Lie;
  greenside: boolean;
  /** Seeded lie scatter ∈ [−1, 1]. */
  scatter: number;
  /** Putt meter full scale, metres (putts only). */
  puttScale: number;
};

/** Start-line offset that brings a shaped shot back to the aim (per unit
 * of tilt). */
const SHAPE_START = 0.42;
export const SHAPE_TILT = 4 * DEG;

export function launchFor(input: ShotInput, ctx: LaunchContext): Launch {
  const club: Club = CLUB[input.club];
  if (input.club === "P" || input.type === "putt") {
    const a = stimpDecel(ctx.tuning.greenStimp);
    const d = Math.max(0, input.power) * ctx.puttScale;
    return { speed: Math.sqrt(2 * a * d), angle: 0, dir: input.aim, spin: 0, tilt: 0, roll: true };
  }
  const type = club.types.includes(input.type) ? input.type : "full";
  const tp = SHOT_TYPES[type];
  const [full, alpha] = launchSpeed(club.id, type);
  const lf = lieFactors(ctx.lie, club.id, ctx.tuning, ctx.greenside, ctx.scatter);
  let carry = carryFraction(input.power) * lf.dist;
  let angle = club.launch * tp.launch * DEG;
  let spin = club.spin * tp.spin * lf.spin;
  let face = 0,
    tilt = 0;
  let mishit: string | undefined;
  const c = input.contact;
  const ac = Math.abs(c);
  if (ac <= 1) {
    const eff = (Math.sign(c) * Math.max(0, ac - 0.2)) / 0.8;
    face = eff * club.face * DEG;
    tilt = eff * club.face * 2.5 * DEG;
    carry *= 1 - 0.04 * c * c;
  } else if (c > 1) {
    const k = Math.min(1, (c - 1) / 0.6);
    face = club.face * (1 + 0.4 * k) * DEG;
    tilt = club.face * 1.8 * DEG;
    angle *= 0.6;
    spin *= 0.5;
    carry *= 0.88 - 0.08 * k;
    mishit = "Thin";
  } else {
    const k = Math.min(1, (-c - 1) / 0.6);
    face = -club.face * (1 + 0.3 * k) * DEG;
    tilt = -club.face * 1.2 * DEG;
    carry *= 0.6 - 0.2 * k;
    angle *= 1.05;
    mishit = "Fat";
  }
  // A shank: a lunge (very early) out of long grass, off the hosel.
  if (c < -1.4 && (ctx.lie.surface === "rough" || ctx.lie.surface === "deep")) {
    face = 40 * DEG;
    tilt = 0;
    carry *= 0.5;
    mishit = "Shank";
  }
  // Shape: draw (−) to fade (+), started the other way.
  const shape = Math.max(-2, Math.min(2, Math.round(input.shape)));
  const shapeTilt = shape * SHAPE_TILT;
  if (shape > 0) {
    carry *= 1 - 0.015 * shape;
    spin *= 1 + 0.05 * shape;
  } else if (shape < 0) spin *= 1 + 0.05 * shape;
  tilt += shapeTilt;
  // Slope under the ball: uphill flies higher and shorter; above the feet draws.
  angle += Math.atan(ctx.lie.up) * 0.6;
  tilt += -ctx.lie.side * 30 * DEG;
  const speed = full * Math.pow(Math.max(0.0001, carry), 1 / alpha);
  return {
    speed,
    angle: Math.max(2 * DEG, angle),
    dir: input.aim + face * 0.85 - shapeTilt * SHAPE_START,
    spin,
    tilt,
    mishit,
  };
}

/** Putt meter full scale: the next step above 1.6 × the distance (§4.2). */
export function puttScale(distance: number) {
  for (const s of [3, 6, 12, 24, 40]) if (s >= distance * 1.6) return s;
  return 40;
}
