/**
 * Regatta rivals and tuning bots (PLAN_GAMES §2.2), pure and seeded. Rivals
 * run the same `stepBoat` as the player; this module only decides their
 * input, and a character each (Blue defends, White is clean, Green drafts
 * and leans).
 *
 * Novice (Easy) crews row the painted line by feel: pure pursuit with a
 * curvature feed-forward, Hold Water before a bend they cannot make, boost
 * on the straights. Varsity and Head crews race properly: a planned
 * minimum-curvature line (shaving every apex buoy for a Perfect, through the
 * arch dead straight), tracked by pure pursuit in the plan; a rocket start;
 * a draft then a slingshot out of the wake; no rowing up anyone's stern;
 * boost only where the line is straight enough to carry it; Head keeps a
 * charge back for the final lap.
 */
import { APEX_D, HALF_WIDTH, bendAhead, headingAt, kappa, lineOffset, toPlan, wrapS, type Course, type Vec2 } from "./rowCourse";
import { BOOST, BRIDGE, BUOY, CORNER, HULL_HALF, PEDAL, ROCKET, SLIP, hullGap, TURN_RATE, rand, type Boat, type Race, type RowInput } from "./rowing";

export const LOOK_AHEAD = 9;

function pursue(b: Boat, targetD: number, s: number, race: Race, out: RowInput) {
  const k = kappa(race.course, b.s);
  const turn = TURN_RATE * Math.max(0.4, Math.min(1, b.v / 8));
  const ff = (k * b.v) / turn;
  // A capped approach angle: a boat swinging across at 40° cannot stop.
  const want = Math.max(-2, Math.min(2, Math.atan2(targetD - b.d, LOOK_AHEAD)));
  out.steer = Math.max(-1, Math.min(1, ff + (want - b.th) * 2.6));
}

/** Hold Water when this bend, 0.9 s ahead, is too tight at this speed. */
function needsHold(race: Race, b: Boat): boolean {
  const k = kappa(race.course, b.s + b.v * 0.9);
  if (k === 0) return false;
  const R = 1 / Math.abs(k);
  return b.v > 1.08 * TURN_RATE * (R + 3.5);
}

function boostOnStraight(race: Race, b: Boat, out: RowInput) {
  // Spend a charge on a straight of at least 25 u (press on alternate steps).
  const straight = kappa(race.course, b.s) === 0 && !bendAhead(race.course, b.s, 25);
  out.boost = race.t > 0.3 && straight && b.meter >= 100 && b.boostT <= 0 && !b.prevBoost;
}

/** Clearance a crew leaves to the arch's abutments (hull, bow sweep, nerve). */
const BRIDGE_MARGIN = 1.2;

/** A rival's input for this step. */
export function rivalInput(race: Race, b: Boat, out: RowInput): RowInput {
  if (race.cup !== "novice") return sharpInput(race, b, out);
  out.boost = out.hold = false;
  const c = race.course,
    p = race.boats[0];
  const s = b.s + LOOK_AHEAD;
  let target = lineOffset(c, s);
  if (b.id === 1) {
    // Blue defends the inside when you are close behind.
    const gap = b.s - p.s;
    if (gap > 0 && gap < 8) {
      const bend = bendAhead(c, b.s, 40);
      if (bend) target += Math.sign(bend.k) * 1.5;
    }
  } else if (b.id === 3) {
    // Green drafts whoever is just ahead, and leans on you at the apex.
    for (const o of race.boats) {
      const ds = o.s - b.s;
      if (o !== b && ds > 3 && ds < 14 && Math.abs(o.d - target) < 4) {
        target = o.d;
        break;
      }
    }
    const bend = bendAhead(c, b.s, 0);
    if (bend && Math.abs(p.s - b.s) < 3) target += Math.sign(p.d - b.d) * 1.5;
  }
  target = steerClear(race, b, avoid(race, b, target));
  target = Math.max(-7.6, Math.min(7.6, target));
  pursue(b, target, s, race, out);
  out.hold = needsHold(race, b);
  boostOnStraight(race, b, out);
  return out;
}

/** Pull out of a boat's stern rather than rowing up it (side: more room). */
function avoid(race: Race, b: Boat, target: number): number {
  for (const o of race.boats) {
    if (o === b || o.finished) continue;
    const ds = o.s - b.s;
    if (ds > 0 && ds < 10 && Math.abs(o.d - target) < 2.6) {
      const side = o.d > 0 ? -1 : 1;
      return o.d + side * 2.8;
    }
    // Alongside: hold your water, don't row into him.
    if (ds > -4 && ds <= 0 && Math.abs(o.d - b.d) < 3 && Math.sign(target - b.d) === Math.sign(o.d - b.d)) return b.d - Math.sign(o.d - b.d) * 0.5;
  }
  return target;
}

/** The obstacles are solid: thread the bridge's arch, and pass
 * behind a pedal boat rather than across its bow. */
export function steerClear(race: Race, b: Boat, target: number, pedals = true): number {
  const c = race.course;
  const w = wrapS(c, b.s);
  let ds = c.bridge - w;
  if (c.closed && ds < -c.length / 2) ds += c.length;
  if (ds > -4 && ds < 28) {
    const lane = BRIDGE.gap - BRIDGE_MARGIN;
    target = Math.max(-lane, Math.min(lane, target));
  }
  // Leave the apex buoys a boat's width on the inside.
  for (const bend of c.bends) {
    let db = bend.apexS - w;
    if (c.closed && db < -c.length / 2) db += c.length;
    if (c.closed && db > c.length / 2) db -= c.length;
    if (db > -5 && db < 12) {
      const inside = Math.sign(bend.apexD);
      const lim = Math.abs(bend.apexD) - BUOY.radius - HULL_HALF - 0.4;
      if (target * inside > lim) target = lim * inside;
      // Look ahead along the current heading: if the hull would touch the
      // buoy within ~0.7 s, swing wide now rather than hitting it.
      if (db > -2 && aheadHits(race, b, bend.apexS, bend.apexD, BUOY.radius)) target = bend.apexD - inside * 3;
    }
  }
  if (pedals) for (const p of race.pedals) {
    let dp = p.s - w;
    if (c.closed && dp < -c.length / 2) dp += c.length;
    if (dp < -3 || dp > 6 + b.v * 1.6) continue;
    // Where the pedal boat will be when we get there, and which way it goes.
    const eta = Math.max(0, dp) / Math.max(4, b.v);
    const ph = race.t * (3 / 8) + p.phase;
    const at = Math.sin(ph + eta * (3 / 8)) * PEDAL.amp;
    const dir = Math.cos(ph + eta * (3 / 8)) >= 0 ? 1 : -1;
    if (Math.abs(at - target) < PEDAL.radius + 1.6) target = at - dir * (PEDAL.radius + 2);
    const pv = Math.cos(ph) * PEDAL.amp * (3 / 8);
    if (aheadHits(race, b, p.s, p.d, PEDAL.radius, pv)) target = p.d - dir * (PEDAL.radius + 3.5);
  }
  return target;
}

/** Varsity / Head: pass a pedal boat where it will not be. Where it is
 * when we arrive (it sweeps ±6.6 at 3 u/s), then the side with more water:
 * near either end of its sweep, inside it; mid-sweep, behind it. */
function dodgePedals(race: Race, b: Boat, target: number): number {
  const c = race.course;
  for (const p of race.pedals) {
    let dp = p.s - wrapS(c, b.s);
    if (c.closed && dp < -c.length / 2) dp += c.length;
    if (dp < -4 || dp > 8 + b.v * 1.8) continue;
    const eta = Math.max(0, dp) / Math.max(4, b.v);
    const ph = race.t * (3 / 8) + p.phase + eta * (3 / 8);
    const at = Math.sin(ph) * PEDAL.amp,
      dir = Math.cos(ph) >= 0 ? 1 : -1;
    const clear = PEDAL.radius + HULL_HALF + 2;
    // Its whole path while we pass it (a hull length either side of eta).
    const lo = Math.min(at, Math.sin(ph - 0.5) * PEDAL.amp, Math.sin(ph + 0.5) * PEDAL.amp),
      hi = Math.max(at, Math.sin(ph - 0.5) * PEDAL.amp, Math.sin(ph + 0.5) * PEDAL.amp);
    if (target > lo - clear && target < hi + clear) {
      const side = Math.abs(at) > 3.5 ? -Math.sign(at) : -dir;
      target = side > 0 ? hi + clear : lo - clear;
      if (Math.abs(target) > PLAN_EDGE + 1) target = side > 0 ? lo - clear : hi + clear;
    }
  }
  return target;
}

function aheadHits(race: Race, b: Boat, os: number, od: number, R: number, vd = 0): boolean {
  const s0 = b.s,
    d0 = b.d;
  let hit = false;
  for (const t of LOOK_T) {
    b.s = s0 + b.v * Math.cos(b.th) * t;
    b.d = d0 + b.v * Math.sin(b.th) * t;
    if (hullGap(race, b, os, od + vd * t, R + 0.4) > 0) {
      hit = true;
      break;
    }
  }
  b.s = s0;
  b.d = d0;
  return hit;
}
const LOOK_T = [0.25, 0.5, 0.75] as const;

export type RowBot = "passenger" | "centre" | "line" | "ace" | "masher";
export const ROW_BOTS: readonly RowBot[] = ["passenger", "centre", "line", "ace", "masher"];
export type RowBotMemory = { steer: number; next: number };
export const rowBotMemory = (): RowBotMemory => ({ steer: 0, next: 0 });

/** The player's boat driven by a tuning bot. */
export function botInput(race: Race, bot: RowBot, m: RowBotMemory, out: RowInput): RowInput {
  const b = race.boats[0],
    c = race.course;
  out.boost = out.hold = false;
  out.steer = 0;
  if (bot === "passenger") {
    out.boost = !b.prevBoost && race.t > 0.2;
    return out;
  }
  if (bot === "masher") {
    if (race.t >= m.next) {
      m.next = race.t + 1 / 3;
      m.steer = rand(race) * 2 - 1;
    }
    out.steer = m.steer;
    out.boost = rand(race) < 0.02;
    return out;
  }
  const s = b.s + LOOK_AHEAD;
  if (bot === "centre") {
    pursue(b, 0, s, race, out);
    out.hold = needsHold(race, b);
    return out;
  }
  // Line / Ace: the racing line, boost on straights, draft a nearby wake.
  let target = lineOffset(c, s);
  for (const o of race.boats) {
    const ds = o.s - b.s;
    if (o === b || o.finished) continue;
    if (ds > 9.5 && ds < 14 && Math.abs(o.d - target) < 2) {
      target = o.d; // tuck into the wake
      break;
    }
    if (ds > -4 && ds <= 0 && Math.abs(o.d - b.d) < 3 && Math.sign(target - b.d) === Math.sign(o.d - b.d)) {
      target = b.d - Math.sign(o.d - b.d) * 0.5; // alongside: give him room
      break;
    }
    if (ds > 0 && ds <= 9.5 && Math.abs(o.d - b.d) < 2.8) {
      target = o.d + (o.d > 0 ? -2.9 : 2.9); // pull out and slingshot past
      break;
    }
  }
  const clear = race.boats.every((o) => o === b || Math.abs(o.s - b.s) > 12);
  if (bot === "ace" && clear) {
    // Shave the apex buoy (gap ≤ 1.8 is Perfect) when nobody is near.
    const w = wrapS(c, b.s + 4);
    for (const bend of c.bends) {
      const ds = Math.abs(w - bend.apexS);
      if (ds < 10) target = Math.sign(bend.k) * (APEX_D - 1.1) * (1 - ds / 20) + target * (ds / 20);
    }
  }
  if (bot === "ace" && race.t > -0.05 && race.t < 0.05 && !b.rocketUsed) out.boost = !b.prevBoost;
  target = steerClear(race, b, Math.max(-7.6, Math.min(7.6, target)));
  pursue(b, target, s, race, out);
  out.hold = needsHold(race, b);
  if (!out.boost) boostOnStraight(race, b, out);
  return out;
}

// ── The planned line (Varsity / Head) ──────────────────────────────────────

const STEP = 1;
/** Widest the planned line goes: clear of the shallows (7.5) with the hull. */
const PLAN_EDGE = 6.6;
/** At an apex buoy: inside the Perfect gap (1.8), a hull clear of the buoy. */
const PLAN_APEX = APEX_D - BUOY.radius - HULL_HALF - 0.4;
const PLAN_PERFECT = APEX_D - CORNER.perfect + 0.2;
const PLAN_SWEEPS = 150;
type Plan = { n: number; d: Float32Array; k: Float32Array };
const plans = new Map<Course, Plan>();

/**
 * The minimum-curvature line within the corridor (Gauss–Seidel on the
 * squared second difference of the plan points, clamped to the bounds each
 * sweep), and its curvature. Built once per course, ~10 ms.
 */
export function planFor(c: Course): Plan {
  let plan = plans.get(c);
  if (plan) return plan;
  const n = Math.floor(c.length / STEP) + (c.closed ? 0 : 1);
  const cx = new Float64Array(n),
    cy = new Float64Array(n),
    nx = new Float64Array(n),
    ny = new Float64Array(n),
    lo = new Float64Array(n),
    hi = new Float64Array(n),
    d = new Float64Array(n),
    px = new Float64Array(n),
    py = new Float64Array(n);
  const q: Vec2 = { x: 0, y: 0 };
  const near = (s: number, at: number) => {
    let ds = s - at;
    if (c.closed && ds > c.length / 2) ds -= c.length;
    if (c.closed && ds < -c.length / 2) ds += c.length;
    return Math.abs(ds);
  };
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    toPlan(c, s, 0, q);
    cx[i] = px[i] = q.x;
    cy[i] = py[i] = q.y;
    const h = headingAt(c, s);
    nx[i] = -Math.sin(h);
    ny[i] = Math.cos(h);
    lo[i] = -PLAN_EDGE;
    hi[i] = PLAN_EDGE;
    for (let j = 0; j < c.bends.length; j++) {
      const b = c.bends[j],
        gap = near(s, b.apexS),
        side = Math.sign(b.apexD);
      if (gap >= 7) continue;
      // Clear of the buoy; and, round a bend with no opposite apex hard by
      // (a chicane is taken straight), inside the Perfect gap at the apex.
      if (side > 0) hi[i] = PLAN_APEX;
      else lo[i] = -PLAN_APEX;
      if (gap < 1.5 && !chicane(c, j)) {
        if (side > 0) lo[i] = PLAN_PERFECT;
        else hi[i] = -PLAN_PERFECT;
      }
    }
    if (near(s, c.bridge) < 9) {
      hi[i] = Math.min(hi[i], BRIDGE.gap - BRIDGE_MARGIN - 0.4);
      lo[i] = Math.max(lo[i], -(BRIDGE.gap - BRIDGE_MARGIN - 0.4));
    }
    if (!c.closed && (i < 3 || i > n - 4)) lo[i] = hi[i] = 0;
  }
  const wrap = (i: number) => (c.closed ? (i < 0 ? i + n : i >= n ? i - n : i) : i < 0 ? 0 : i >= n ? n - 1 : i);
  // Coarse to fine: relax every h-th point against its h-neighbours (the
  // biharmonic stencil), then fill in between linearly and halve h.
  for (let h = 16; h >= 1; h >>= 1) {
    for (let it = 0; it < PLAN_SWEEPS; it++)
      for (let i = 0; i < n; i += h) {
        const a = wrap(i - 2 * h),
          b = wrap(i - h),
          e = wrap(i + h),
          f = wrap(i + 2 * h);
        const tx = (4 * (px[b] + px[e]) - px[a] - px[f]) / 6,
          ty = (4 * (py[b] + py[e]) - py[a] - py[f]) / 6;
        const v = Math.max(lo[i], Math.min(hi[i], (tx - cx[i]) * nx[i] + (ty - cy[i]) * ny[i]));
        d[i] = v;
        px[i] = cx[i] + nx[i] * v;
        py[i] = cy[i] + ny[i] * v;
      }
    if (h > 1)
      for (let i = 0; i < n; i++) {
        const u = (i % h) / h;
        if (u === 0) continue;
        const v = Math.max(lo[i], Math.min(hi[i], d[wrap(i - (i % h))] * (1 - u) + d[wrap(i - (i % h) + h)] * u));
        d[i] = v;
        px[i] = cx[i] + nx[i] * v;
        py[i] = cy[i] + ny[i] * v;
      }
  }
  const k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // Menger curvature of three points two steps apart, signed (+ left).
    const a = wrap(i - 2),
      e = wrap(i + 2);
    const cross = (px[i] - px[a]) * (py[e] - py[i]) - (py[i] - py[a]) * (px[e] - px[i]);
    const l = Math.hypot(px[i] - px[a], py[i] - py[a]) * Math.hypot(px[e] - px[i], py[e] - py[i]) * Math.hypot(px[e] - px[a], py[e] - py[a]);
    k[i] = l > 1e-9 ? (2 * cross) / l : 0;
  }
  plan = { n, d: Float32Array.from(d), k };
  plans.set(c, plan);
  return plan;
}

/** Is bend j half of a chicane (an opposite bend's apex within 25 u)? */
function chicane(c: Course, j: number): boolean {
  const b = c.bends[j];
  for (const o of c.bends) {
    if (o === b || Math.sign(o.k) === Math.sign(b.k)) continue;
    let ds = Math.abs(o.apexS - b.apexS);
    if (c.closed) ds = Math.min(ds, c.length - ds);
    if (ds < 25) return true;
  }
  return false;
}

function sample(c: Course, arr: Float32Array, n: number, s: number): number {
  let f = (c.closed ? wrapS(c, s) : Math.max(0, Math.min(c.length, s))) / STEP;
  if (!c.closed) f = Math.min(n - 1, f);
  const i = Math.floor(f),
    u = f - i;
  const j = c.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
  return arr[i % n] + (arr[j] - arr[i % n]) * u;
}
/** The planned line's offset at s. */
export const planD = (c: Course, s: number) => sample(c, planFor(c).d, planFor(c).n, s);
/** The planned line's curvature at s (plan units, + left). */
export const planK = (c: Course, s: number) => sample(c, planFor(c).k, planFor(c).n, s);

const turnMax = (v: number) => TURN_RATE * Math.max(0.4, Math.min(1, v / 8));
const pB: Vec2 = { x: 0, y: 0 },
  pT: Vec2 = { x: 0, y: 0 };

/** Pure pursuit onto (s + L, dT) in the plan. */
function trackTo(race: Race, b: Boat, L: number, dT: number, out: RowInput) {
  const c = race.course;
  toPlan(c, b.s, b.d, pB);
  toPlan(c, b.s + L, dT, pT);
  const dx = pT.x - pB.x,
    dy = pT.y - pB.y;
  let a = Math.atan2(dy, dx) - (headingAt(c, b.s) + b.th);
  a = Math.atan2(Math.sin(a), Math.cos(a));
  // (At a standstill, still turn towards it: a stopped crew is not stuck.)
  const omega = (Math.max(4, b.v) * 2 * Math.sin(a)) / Math.max(1, Math.hypot(dx, dy));
  const max = turnMax(b.v);
  out.steer = Math.max(-1, Math.min(1, omega / max));
  // No Hold Water: the planned line never needs it, and recovering a line
  // with it (45% slower while held) loses more than going round wide.
  out.hold = false;
}

/** Is the planned line straight enough, over a boost's run, to carry one? */
function boostable(c: Course, b: Boat): boolean {
  const v = b.v * BOOST.mult,
    run = v * BOOST.time;
  for (let u = 0; u <= run; u += 3) if (Math.abs(planK(c, b.s + u)) * v > TURN_RATE * 0.92) return false;
  return true;
}

/** Varsity / Head: the planned line, raced. */
const PT = 0.6, PD = 3.2;
function sharpInput(race: Race, b: Boat, out: RowInput): RowInput {
  const c = race.course,
    p = race.boats[0];
  out.boost = out.hold = false;
  // Rocket start on the gun (Head: every crew; Varsity: Blue and Green).
  const rocket = race.cup === "head" || b.id !== 2;
  if (race.t < 0) {
    out.steer = 0;
    out.boost = rocket && race.t > -ROCKET.window * 0.6 && !b.prevBoost;
    return out;
  }
  const L = Math.max(6, b.v * 1.1);
  const sa = b.s + L;
  // Aim a little inside a curving line: the steering lags it otherwise.
  const line = planD(c, sa) + planK(c, sa) * 16;
  let dT = line;
  // Traffic: the nearest boat that matters decides. Hulls touch inside
  // 8.2 along and 1.8 across, so keep 2.6 across when overlapping, and only
  // sit in a wake from 8.8 back.
  let best = Infinity,
    evade = false;
  for (const o of race.boats) {
    if (o === b || o.finished) continue;
    const ds = o.s - b.s,
      // Across, as it will be in 0.4 s at the present headings.
      dd = o.d - b.d + (o.v * Math.sin(o.th) - b.v * Math.sin(b.th)) * (o.id === 0 ? PT : 0.4);
    const far = Math.abs(ds);
    if (far >= best) continue;
    if (far < 8.8 && Math.abs(dd) < (o.id === 0 ? PD : 2.8)) {
      // Overlapping: move off his line, on the side with the water.
      best = far;
      evade = true;
      const away = dd > 0.05 ? -1 : dd < -0.05 ? 1 : b.d > 0 ? -1 : 1;
      let to = o.d + away * 2.8;
      if (Math.abs(to) > PLAN_EDGE && ds > 2) to = o.d - away * 2.8;
      dT = Math.max(-PLAN_EDGE, Math.min(PLAN_EDGE, to));
    } else if (ds >= 8.8 && ds < 11 && Math.abs(o.d - dT) < 2.4 && (b.armed || b.v > o.v + 0.4)) {
      // Closing on his stern (or armed): pull out now and slingshot past.
      best = far;
      evade = true;
      const left = o.d + 2.8,
        right = o.d - 2.8;
      const okL = left < PLAN_EDGE,
        okR = right > -PLAN_EDGE;
      dT = okL && (!okR || Math.abs(left - line) < Math.abs(right - line)) ? left : right;
    } else if (ds >= 8.8 && ds < SLIP.to - 0.5 && Math.abs(o.d - line) < 2.6 && !b.armed) {
      // A wake on the line: tuck in until armed.
      best = far;
      dT = o.d;
    }
  }
  // Blocking: with you on his stern and pulling out to pass, a defender
  // moves across onto your line (once, and never into you). Blue always
  // defends; on the Head's last lap, everyone does.
  const gap = b.s - p.s;
  const lastLap = race.total - b.s < c.length * (c.closed ? 1 : 0.4);
  if (!evade && !p.finished && gap > 8.8 && gap < 14 && (b.id === 1 || (race.cup === "head" && lastLap))) {
    const off = p.d - b.d;
    if (Math.abs(off) > 1 && Math.abs(off) < 4) dT = b.d + Math.sign(off) * Math.min(Math.abs(off), 1.6);
  } else if (b.id === 1 && race.cup === "head" && !evade && gap > 0 && gap < 9) {
    // ...and covers the inside of the next bend when you are alongside.
    const bend = bendAhead(c, b.s, 30);
    if (bend) dT += Math.sign(bend.k) * 1.2;
  } else if (b.id === 3 && !evade && kappa(c, b.s) !== 0 && Math.abs(gap) < 3) {
    // Green leans on you at the apex.
    dT += Math.sign(p.d - b.d) * 0.8;
  }
  const free = steerClear(race, b, Math.max(-PLAN_EDGE, Math.min(PLAN_EDGE, dT)), false);
  dT = dodgePedals(race, b, free);
  // Dodging a pedal boat: turn now, not in 13 u.
  if (dT !== free) evade = true;
  dT = Math.max(-HALF_WIDTH + 2, Math.min(HALF_WIDTH - 2, dT));
  trackTo(race, b, evade ? 10 : L, dT, out);
  // Wedged against something at a crawl: lie along the course and let the
  // hull slide off it (steering at it only turns the bow back in).
  if (b.v < 3 && b.hitT > 0) out.steer = Math.max(-1, Math.min(1, -b.th * 2));
  // Boost where the line will carry it; Head keeps one charge for the last lap.
  const keep = race.cup === "head" && !lastLap ? 2 * BOOST.charge : BOOST.charge;
  const spend = b.meter >= keep || (b.meter >= BOOST.charge && race.total - b.s < 60);
  out.boost = race.t > 0.3 && spend && b.boostT <= 0 && !b.prevBoost && boostable(c, b);
  return out;
}
