/** Lead arc, power bands, scatter, tips, and the catch/interception call. */
import {
  BREAKUP_K,
  BREAK_R,
  CUSHION,
  ROUTE_SPEED,
  SAFETY,
  TUTORIAL_DEF,
  CATCH_R,
  CATCH_Z,
  FIELD_W,
  GRAVITY,
  MAGNET,
  MAGNET_HARD,
  MAN0,
  MAX_RANGE,
  OPEN_SAFE,
  PERFECT_BAND,
  PERFECT_BOOST_S,
  PERFECT_CATCH,
  PERFECT_SCATTER,
  PICK_K,
  PICK_NO_RECEIVER,
  PICK_R,
  PRESSURE_R,
  QB,
  QB_SPEED,
  RELEASE_Z,
  RUSH0,
  SCATTER_D,
  SCATTER_PRESSURE,
  SCATTER_RUN,
  SLOTS,
  T1,
  TARGET_BAND,
  TARGETS,
  flightTime,
} from "./constants";
import { routePos } from "./routes";
import { draw } from "./rng";
import { RIVALS } from "./season";
import { EV_CATCH, EV_INCOMPLETE, EV_PERFECT, EV_PICK, EV_THROW, type GameState } from "./types";

export const leadOut = new Float64Array(4); // x, y, T, d

/** Where receiver `i` will be when a ball thrown now arrives (3 fixed-point passes). */
export function leadPoint(s: GameState, i: number): Float64Array {
  const qx = s.x[QB],
    qy = s.y[QB];
  let px = s.x[i],
    py = s.y[i],
    T = 0,
    d = 0;
  for (let k = 0; k < 3; k++) {
    d = Math.min(MAX_RANGE, Math.hypot(px - qx, py - qy));
    T = flightTime(d);
    const o = routePos(s.route[i], s.side[i], s.t + T);
    px = clampX(s.ax[i] + o[0]);
    py = clampY(s.ay[i] + o[1]);
  }
  leadOut[0] = px;
  leadOut[1] = py;
  leadOut[2] = flightTime(Math.min(MAX_RANGE, Math.hypot(px - qx, py - qy)));
  leadOut[3] = Math.hypot(px - qx, py - qy);
  return leadOut;
}
export const clampX = (x: number) => Math.max(0.6, Math.min(FIELD_W - 0.6, x));
export const clampY = (y: number) => Math.min(109, y);

/**
 * Predicted openness of a throw to receiver `i` now: how far the nearest
 * defender will be from the lead point when the ball lands. Man defenders
 * follow their lagged route point until they react, then close on the ball.
 */
export function throwOpenness(s: GameState, i: number): number {
  const l = leadPoint(s, i);
  const lx = l[0],
    ly = l[1],
    T = l[2];
  const rv = RIVALS[s.rival];
  const v = rv.speed * ROUTE_SPEED * (s.mode === "tutorial" ? TUTORIAL_DEF : 1);
  const react = Math.min(T, rv.react);
  let dd = Infinity;
  for (let k = MAN0; k < SLOTS; k++) {
    let px = s.x[k],
      py = s.y[k];
    if (k < SAFETY) {
      // Until it reacts, a man defender keeps chasing its lagged route point.
      const j = k - MAN0 + T1;
      const o = routePos(s.route[j], s.side[j], s.t + react - rv.lag);
      const tx = clampX(s.ax[j] + o[0] + s.side[j] * 0.4),
        ty = clampY(s.ay[j] + o[1] + CUSHION);
      const gap = Math.hypot(tx - px, ty - py),
        reach = v * react;
      const f = gap <= reach ? 1 : reach / gap;
      px += (tx - px) * f;
      py += (ty - py) * f;
    }
    const d = Math.hypot(px - lx, py - ly);
    const near = d < BREAK_R ? Math.max(0, d - (T - react) * v) : d;
    if (near < dd) dd = near;
  }
  return dd;
}

/** Ball height `t` s into a flight of `T` s (released at RELEASE_Z, caught at CATCH_Z). */
export function ballZ(t: number, T: number) {
  const vz = 0.5 * GRAVITY * T - (RELEASE_Z - CATCH_Z) / T;
  return RELEASE_Z + vz * t - 0.5 * GRAVITY * t * t;
}

/** True when a rusher is within PRESSURE_R of the QB. */
export function pressured(s: GameState) {
  for (let r = RUSH0; r < SLOTS; r++) if (Math.hypot(s.x[r] - s.x[QB], s.y[r] - s.y[QB]) < PRESSURE_R) return true;
  return false;
}

/** The needed power for a targeted throw to receiver `i` right now. */
export const neededPowerFor = (s: GameState, i: number) => Math.min(1, leadPoint(s, i)[3] / MAX_RANGE);

/**
 * Releases the ball. `target` 1–4 (targeted) or −1 (free, at tx/ty, magnetised
 * to a lead point). `power` < 0 = auto (on target, never perfect).
 */
export function throwBall(s: GameState, target: number, tx: number, ty: number, power: number) {
  const qx = s.x[QB],
    qy = s.y[QB];
  let i = target,
    lx = 0,
    ly = 0,
    pStar = 0,
    p = power;
  if (i < T1) {
    // Free throw: snap to the nearest lead point within the magnet radius.
    const magnet = s.rival >= 4 ? MAGNET_HARD : MAGNET;
    let best = magnet;
    i = 0;
    for (let k = T1; k < T1 + TARGETS; k++) {
      const l = leadPoint(s, k);
      const dd = Math.hypot(l[0] - tx, l[1] - ty);
      if (dd < best) {
        best = dd;
        i = k;
      }
    }
    if (p < 0) p = Math.min(1, Math.hypot(tx - qx, ty - qy) / MAX_RANGE);
  }
  let perfect = false;
  if (i >= T1) {
    const l = leadPoint(s, i);
    lx = l[0];
    ly = l[1];
    pStar = Math.min(1, l[3] / MAX_RANGE);
    if (p < 0) p = pStar;
    else perfect = Math.abs(p - pStar) <= PERFECT_BAND;
    if (Math.abs(p - pStar) > TARGET_BAND) {
      // Off the band: the ball slides short or long along the line.
      const d = Math.hypot(lx - qx, ly - qy) || 1;
      const land = Math.min(1, p) * MAX_RANGE;
      lx = qx + ((lx - qx) / d) * land;
      ly = qy + ((ly - qy) / d) * land;
    }
  } else {
    const d = Math.hypot(tx - qx, ty - qy) || 1;
    const land = Math.min(MAX_RANGE, d);
    lx = qx + ((tx - qx) / d) * land;
    ly = qy + ((ty - qy) / d) * land;
  }
  // Scatter (two draws: angle, radius).
  const d = Math.hypot(lx - qx, ly - qy);
  const onRun = Math.hypot(s.vx[QB], s.vy[QB]) > QB_SPEED * 0.6;
  const radius = (SCATTER_D * d + (pressured(s) ? SCATTER_PRESSURE : 0) + (onRun ? SCATTER_RUN : 0)) * (perfect ? PERFECT_SCATTER : 1);
  const a = draw(s.rng, 0) * Math.PI * 2,
    r = draw(s.rng, 0) * radius;
  lx += Math.cos(a) * r;
  ly += Math.sin(a) * r;
  const b = s.ball;
  b[0] = b[3] = qx;
  b[1] = b[4] = qy;
  b[2] = RELEASE_Z;
  b[5] = lx;
  b[6] = ly;
  b[7] = 0;
  b[8] = flightTime(Math.min(MAX_RANGE, Math.hypot(lx - qx, ly - qy)));
  s.carrier = -1;
  s.thrownTo = i;
  s.perfect = perfect;
  s.sinceThrow = 0;
  s.phase = "air";
  s.stats.attempts++;
  emit(s, EV_THROW);
  if (perfect) emit(s, EV_PERFECT);
}

export function emit(s: GameState, ev: number) {
  if (s.eventCount < s.events.length) s.events[s.eventCount++] = ev;
}

/** Nearest slot in [from, to) to (x, y): returns the distance, sets `nearOut`. */
export let nearOut = 0;
export function nearest(s: GameState, x: number, y: number, from: number, to: number): number {
  let best = Infinity;
  nearOut = -1;
  for (let k = from; k < to; k++) {
    if (s.state[k] === 2) continue;
    const d = Math.hypot(s.x[k] - x, s.y[k] - y);
    if (d < best) {
      best = d;
      nearOut = k;
    }
  }
  return best;
}

/** The ball arrives: catch, broken up, or picked off (one draw when it is contested). */
export function resolveArrival(s: GameState) {
  const px = s.ball[5],
    py = s.ball[6];
  const dr = nearest(s, px, py, T1, T1 + TARGETS);
  const receiver = nearOut;
  const dd = nearest(s, px, py, MAN0, SLOTS);
  const hawk = RIVALS[s.rival].hawk * (s.mode === "tutorial" ? 0 : 1);
  const catchR = CATCH_R + (s.perfect ? PERFECT_CATCH : 0);
  const inField = px >= 0 && px <= FIELD_W && py <= 110;
  s.ball[0] = px;
  s.ball[1] = py;
  s.ball[2] = CATCH_Z;
  if (dr > catchR || !inField) {
    if (inField && dd < PICK_R && draw(s.rng, 0) < PICK_NO_RECEIVER * hawk) return pick(s, py);
    return incomplete(s);
  }
  const o = dd - dr;
  const c = s.mode === "tutorial" ? 0 : Math.max(0, Math.min(1, (OPEN_SAFE - o) / 3));
  const r = draw(s.rng, 0);
  const pInt = PICK_K * hawk * c * c,
    pDef = BREAKUP_K * c;
  if (r < pInt) return pick(s, py);
  if (r < pInt + pDef) return incomplete(s);
  s.carrier = receiver;
  s.x[receiver] = px;
  s.y[receiver] = py;
  s.phase = "run";
  if (s.perfect) s.boost = PERFECT_BOOST_S;
  s.stats.completions++;
  emit(s, EV_CATCH);
}

function pick(s: GameState, y: number) {
  s.end = "pick";
  s.spot = Math.max(1, Math.min(99, y));
  s.phase = "dead";
  s.t = 0;
  s.stopped = true;
  emit(s, EV_PICK);
}
export function incomplete(s: GameState) {
  s.end = "incomplete";
  s.spot = s.los;
  s.phase = "dead";
  s.t = 0;
  s.stopped = true;
  emit(s, EV_INCOMPLETE);
}
