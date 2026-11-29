/**
 * One fixed tick (DT) of the game. Allocation-free: everything lives in the
 * state's typed arrays; the input struct is read, never kept.
 */
import {
  BLOCK0,
  BREAK_R,
  BREAK_TACKLE,
  CARRIER_SPEED,
  CARRIER_SPRINT,
  CUSHION,
  DIVE_YD,
  DT,
  FG_MAX,
  FIELD_W,
  JUKE_BREAK,
  JUKE_S,
  JUKE_YD,
  MAN0,
  MID_X,
  OPEN_SAFE,
  PERFECT_BOOST,
  POCKET_W,
  PURSUIT_SPEED,
  QB,
  QB_RUN,
  QB_RUN_SPRINT,
  QB_SPEED,
  QB_SPRINT,
  ROUTE_SPEED,
  RUSH0,
  RUSH_SPEED,
  SAFETY,
  SAFETY_SPEED,
  SLOTS,
  STAMINA_S,
  STUN_S,
  T1,
  TACKLE_R,
  TARGETS,
  TICKER_S,
  TIP_R,
  TIP_WINDOW,
  TIP_Z,
  TUTORIAL_DEF,
  VS_BOX_MAX,
  VS_BOX_MIN,
  VS_LUNGE_DOWN_S,
  VS_LUNGE_R,
  VS_LUNGE_S,
  VS_LUNGE_YD,
  VS_SAFETY_SPEED,
  VS_SNAP_S,
  VS_SPRINT,
} from "./constants";
import { endTicker, fgYards, kickSpec, punt, settle } from "./drive";
import { draw } from "./rng";
import { routePos } from "./routes";
import { RIVALS } from "./season";
import { setRoutes } from "./state";
import { ballZ, clampX, clampY, emit, incomplete, nearest, nearOut, resolveArrival, throwBall } from "./throw";
import { EV_BROKEN, EV_DIVE, EV_JUKE, EV_OUT, EV_SACK, EV_SNAP, EV_TACKLE, EV_TD, EV_TIP, type GameState, type TickInput } from "./types";

/** Seconds a dead ball rests before the next snap is set. */
export const DEAD_S = 0.8;

function toward(s: GameState, i: number, tx: number, ty: number, speed: number) {
  const dx = tx - s.x[i],
    dy = ty - s.y[i];
  const d = Math.hypot(dx, dy);
  const step = speed * DT;
  if (d <= step || d < 1e-6) {
    s.vx[i] = dx / DT;
    s.vy[i] = dy / DT;
    s.x[i] = tx;
    s.y[i] = ty;
  } else {
    s.vx[i] = (dx / d) * speed;
    s.vy[i] = (dy / d) * speed;
    s.x[i] += s.vx[i] * DT;
    s.y[i] += s.vy[i] * DT;
  }
  s.anim[i] += Math.hypot(s.vx[i], s.vy[i]) * DT;
}

/** Defender speed for this rival (slowed in the tutorial). */
const defSpeed = (s: GameState) => RIVALS[s.rival].speed * ROUTE_SPEED * (s.mode === "tutorial" ? TUTORIAL_DEF : 1);

function runRoutes(s: GameState) {
  for (let i = T1; i < T1 + TARGETS; i++) {
    if (i === s.carrier) continue;
    if (s.phase === "air" && i === s.thrownTo) {
      toward(s, i, s.ball[5], s.ball[6], ROUTE_SPEED * (s.perfect ? PERFECT_BOOST : 1));
      continue;
    }
    const o = routePos(s.route[i], s.side[i], s.t);
    toward(s, i, clampX(s.ax[i] + o[0]), clampY(s.ay[i] + o[1]), ROUTE_SPEED * 1.4);
  }
}

function cover(s: GameState) {
  const rv = RIVALS[s.rival];
  const v = defSpeed(s);
  const air = s.phase === "air";
  const reacted = air && s.sinceThrow >= rv.react;
  let deep = T1;
  for (let i = T1; i < T1 + TARGETS; i++) if (s.y[i] > s.y[deep]) deep = i;
  for (let i = T1; i < T1 + TARGETS; i++) {
    const m = MAN0 + i - 1;
    if (reacted && Math.hypot(s.x[m] - s.ball[5], s.y[m] - s.ball[6]) < BREAK_R) {
      toward(s, m, s.ball[5], s.ball[6], v);
      continue;
    }
    const o = routePos(s.route[i], s.side[i], s.t - rv.lag);
    toward(s, m, clampX(s.ax[i] + o[0] + s.side[i] * 0.4), clampY(s.ay[i] + o[1] + CUSHION), v);
  }
  if (s.mode === "versus") return;
  if (reacted) toward(s, SAFETY, s.ball[5], s.ball[6], SAFETY_SPEED * (s.mode === "tutorial" ? TUTORIAL_DEF : 1));
  else toward(s, SAFETY, (s.x[deep] + MID_X) / 2, Math.min(108, Math.max(s.ay[SAFETY], s.y[deep] + 4)), SAFETY_SPEED * 0.8);
}

function pocket(s: GameState) {
  // Blockers protect the pocket: a QB who leaves it frees the rushers.
  const rushing = (s.t >= s.hold || Math.abs(s.x[QB] - MID_X) > POCKET_W) && s.mode !== "tutorial";
  for (let k = 0; k < 2; k++) {
    const r = RUSH0 + k,
      b = BLOCK0 + k;
    if (!rushing) {
      // Engaged: the pair leans and jostles a little toward the QB.
      const wob = Math.sin(s.t * 7 + k * 2) * 0.25;
      toward(s, r, s.ax[r] + wob, s.ay[r] - Math.min(1.5, s.t * 0.4), 1.5);
      toward(s, b, s.x[r] + wob * 0.5, s.y[r] - 0.9, 3);
    } else {
      toward(s, r, s.x[QB], s.y[QB], RUSH_SPEED);
      toward(s, b, s.x[b], s.y[b], 0.5);
    }
  }
}

function moveQb(s: GameState, inp: TickInput) {
  const mx = inp.moveX,
    my = inp.moveY;
  const len = Math.hypot(mx, my);
  const sprint = inp.sprint && s.stamina > 0;
  if (sprint && len > 0) s.stamina = Math.max(0, s.stamina - DT / STAMINA_S);
  const v = sprint ? QB_SPRINT : QB_SPEED;
  if (len > 0.05) {
    const k = Math.min(1, len) / len;
    s.vx[QB] = mx * k * v;
    s.vy[QB] = my * k * v;
    s.x[QB] += s.vx[QB] * DT;
    s.y[QB] += s.vy[QB] * DT;
    s.anim[QB] += v * DT;
  } else s.vx[QB] = s.vy[QB] = 0;
}

function moveCarrier(s: GameState, inp: TickInput) {
  const c = s.carrier;
  const sprint = inp.sprint && s.stamina > 0;
  if (sprint) s.stamina = Math.max(0, s.stamina - DT / STAMINA_S);
  // A scrambling QB is slower than a ball carrier.
  let v = c === QB ? (sprint ? QB_RUN_SPRINT : QB_RUN) : sprint ? CARRIER_SPRINT : CARRIER_SPEED;
  if (s.boost > 0) {
    v *= PERFECT_BOOST;
    s.boost -= DT;
  }
  let dx = inp.moveX * 0.85,
    dy = 1 + 0.35 * inp.moveY;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  s.vx[c] = dx * v;
  s.vy[c] = dy * v;
  if (s.jukeT > 0) {
    s.jukeT -= DT;
    s.vx[c] += (s.jukeDir * JUKE_YD) / JUKE_S;
  }
  s.x[c] += s.vx[c] * DT;
  s.y[c] += s.vy[c] * DT;
  s.anim[c] += v * DT;
  if (inp.action === 1 && !s.jukeUsed) {
    s.jukeUsed = true;
    s.jukeT = JUKE_S;
    let dir = inp.moveX > 0.1 ? 1 : inp.moveX < -0.1 ? -1 : 0;
    if (!dir) {
      // No held direction: step away from the nearest defender.
      nearest(s, s.x[c], s.y[c], MAN0, SLOTS);
      dir = nearOut >= 0 && s.x[nearOut] > s.x[c] ? -1 : 1;
    }
    s.jukeDir = dir;
    emit(s, EV_JUKE);
  }
  if (inp.action === 2) {
    s.y[c] += DIVE_YD;
    emit(s, EV_DIVE);
    return dead(s, s.y[c] >= 100 ? "td" : "dive");
  }
}

function pursue(s: GameState) {
  const c = s.carrier;
  const v = PURSUIT_SPEED * RIVALS[s.rival].speed * (s.mode === "tutorial" ? TUTORIAL_DEF : 1);
  for (let k = MAN0; k < SLOTS; k++) {
    if (k === SAFETY && s.mode === "versus") continue;
    if (s.state[k] === 1) {
      s.timer[k] -= DT;
      if (s.timer[k] <= 0) s.state[k] = 0;
      s.vx[k] *= 0.9;
      s.vy[k] *= 0.9;
      continue;
    }
    const d = Math.hypot(s.x[c] - s.x[k], s.y[c] - s.y[k]);
    const lead = Math.min(0.6, d / v);
    toward(s, k, s.x[c] + s.vx[c] * lead, s.y[c] + s.vy[c] * lead, k >= RUSH0 ? RUSH_SPEED : v);
  }
  // Blockers lead the way a little.
  for (let k = BLOCK0; k < BLOCK0 + 2; k++) toward(s, k, s.x[c] + (k === BLOCK0 ? -1.5 : 1.5), s.y[c] + 2, 6);
}

function tackles(s: GameState) {
  const c = s.carrier;
  if (s.mode === "tutorial") return;
  for (let k = MAN0; k < SLOTS; k++) {
    if (s.state[k] !== 0) continue;
    const r = k === SAFETY && s.defLunge > 0 ? VS_LUNGE_R : TACKLE_R;
    if (Math.hypot(s.x[c] - s.x[k], s.y[c] - s.y[k]) >= r) continue;
    const p = s.jukeT > 0 ? JUKE_BREAK : BREAK_TACKLE;
    if (draw(s.rng, 0) < p) {
      s.state[k] = 1;
      s.timer[k] = STUN_S;
      emit(s, EV_BROKEN);
      continue;
    }
    emit(s, EV_TACKLE);
    return dead(s, s.y[c] <= 0 ? "safety" : "tackle");
  }
}

function dead(s: GameState, end: GameState["end"]) {
  s.end = end;
  s.spot = end === "td" ? 100 : Math.max(0, Math.min(100, s.y[s.carrier < 0 ? QB : s.carrier]));
  s.phase = "dead";
  s.stopped = end === "out" || end === "td" || end === "safety";
  s.t = 0;
  if (end === "td") emit(s, EV_TD);
}

/**
 * Versus: the defending player's free safety. Free before the snap inside
 * the box past the line; a lunge (A) dives VS_LUNGE_YD with a wider tackle,
 * then it is down (no tackles) for VS_LUNGE_DOWN_S.
 */
function moveSafety(s: GameState, def: TickInput | undefined) {
  const k = SAFETY;
  if (s.defDown > 0) {
    s.defDown -= DT;
    s.vx[k] = s.vy[k] = 0;
    if (s.defDown <= 0) s.state[k] = 0;
    return;
  }
  if (s.defLunge > 0) {
    s.x[k] += s.vx[k] * DT;
    s.y[k] += s.vy[k] * DT;
    s.defLunge -= DT;
    if (s.defLunge <= 0) {
      s.defDown = VS_LUNGE_DOWN_S;
      s.state[k] = 2;
    }
    return;
  }
  const mx = def?.moveX ?? 0,
    my = def?.moveY ?? 0;
  const len = Math.hypot(mx, my);
  const sprint = !!def?.sprint && s.defStamina > 0 && len > 0;
  if (sprint) s.defStamina = Math.max(0, s.defStamina - DT / STAMINA_S);
  else if (s.defStamina < 1) s.defStamina = Math.min(1, s.defStamina + DT / (STAMINA_S * 2));
  const v = VS_SAFETY_SPEED * (sprint ? VS_SPRINT : 1);
  if (def?.action === 1 && s.phase !== "presnap") {
    // Lunge: along the stick, else at the ball.
    let dx = mx,
      dy = my;
    if (len < 0.05) {
      const c = s.carrier >= 0 ? s.carrier : QB;
      dx = (s.phase === "air" ? s.ball[0] : s.x[c]) - s.x[k];
      dy = (s.phase === "air" ? s.ball[1] : s.y[c]) - s.y[k];
    }
    const d = Math.hypot(dx, dy) || 1;
    s.vx[k] = (dx / d) * (VS_LUNGE_YD / VS_LUNGE_S);
    s.vy[k] = (dy / d) * (VS_LUNGE_YD / VS_LUNGE_S);
    s.defLunge = VS_LUNGE_S;
    return;
  }
  if (len > 0.05) {
    const q = Math.min(1, len) / len;
    s.vx[k] = mx * q * v;
    s.vy[k] = my * q * v;
    s.x[k] += s.vx[k] * DT;
    s.y[k] += s.vy[k] * DT;
    s.anim[k] += v * DT;
  } else s.vx[k] = s.vy[k] = 0;
  s.x[k] = Math.max(0.6, Math.min(FIELD_W - 0.6, s.x[k]));
  s.y[k] = Math.min(109, s.y[k]);
  if (s.phase === "presnap") s.y[k] = Math.max(s.los + VS_BOX_MIN, Math.min(s.los + VS_BOX_MAX, s.y[k]));
}

/** Advances the game one tick (`def`: the defending player's safety in versus). Returns the same state object. */
export function step(s: GameState, inp: TickInput, def?: TickInput): GameState {
  s.eventCount = 0;
  if (s.mode === "versus" && (s.phase === "presnap" || s.phase === "live" || s.phase === "air" || s.phase === "run")) moveSafety(s, def);
  if (inp.select >= T1 && inp.select < T1 + TARGETS) s.selected = inp.select;
  switch (s.phase) {
    case "presnap":
      if (inp.pick >= 0 && inp.pick < 3 && inp.pick !== s.pick) {
        s.pick = inp.pick;
        setRoutes(s);
        s.boardRev++;
      }
      if (s.mode === "versus") s.presnapT += DT;
      if (inp.snap || (s.mode === "versus" && s.presnapT >= VS_SNAP_S)) snap(s);
      return s;
    case "fourth":
      // Versus has no punts: a punt call is a "go for it".
      if (inp.pick === 1 || (inp.pick === 3 && s.mode === "versus")) {
        s.phase = "presnap";
        s.boardRev++;
      } else if (inp.pick === 2 && fgYards(s.los) <= FG_MAX) {
        s.kick = "fg";
        s.kickYards = fgYards(s.los);
        s.phase = "kick";
        s.boardRev++;
      } else if (inp.pick === 3) punt(s);
      return s;
    case "kick":
    case "over":
      return s;
    case "rival":
      s.tickerT += DT;
      if (inp.snap || s.tickerT >= TICKER_S) endTicker(s);
      return s;
    case "dead":
      s.t += DT;
      s.stats.ticks++;
      if (s.t >= DEAD_S) settle(s);
      return s;
  }
  // Live, air, run.
  s.t += DT;
  s.stats.ticks++;
  if (s.mode !== "tutorial" && s.mode !== "versus") s.clock = Math.max(0, s.clock - DT);
  if (s.phase === "air") s.sinceThrow += DT;
  if (s.stamina < 1 && !inp.sprint) s.stamina = Math.min(1, s.stamina + DT / (STAMINA_S * 2));
  runRoutes(s);
  if (s.phase === "live") {
    cover(s);
    pocket(s);
    moveQb(s, inp);
    if (s.firstOpen < 0) for (let i = T1; i < T1 + TARGETS; i++) if (s.y[i] >= s.los + 1 && nearest(s, s.x[i], s.y[i], MAN0, SLOTS) >= OPEN_SAFE) {
      s.firstOpen = s.t;
      s.stats.firstOpenSum += s.t;
      s.stats.firstOpenN++;
      break;
    }
    if (s.x[QB] < 0 || s.x[QB] > FIELD_W) {
      emit(s, EV_OUT);
      return dead(s, "out"), s;
    }
    if (s.y[QB] > s.los) {
      // Past the line: the QB is a runner now.
      s.carrier = QB;
      s.ran = true;
      s.phase = "run";
      s.stats.carries++;
      return s;
    }
    for (let r = RUSH0; r < SLOTS; r++)
      if (Math.hypot(s.x[r] - s.x[QB], s.y[r] - s.y[QB]) < TACKLE_R) {
        s.stats.sacks++;
        emit(s, EV_SACK);
        return dead(s, s.y[QB] <= 0 ? "safety" : "sack"), s;
      }
    if (inp.throwTarget >= -1) throwBall(s, inp.throwTarget, inp.throwX, inp.throwY, inp.throwPower);
    return s;
  }
  if (s.phase === "air") {
    const b = s.ball;
    b[7] += DT;
    const k = Math.min(1, b[7] / b[8]);
    b[0] = b[3] + (b[5] - b[3]) * k;
    b[1] = b[4] + (b[6] - b[4]) * k;
    b[2] = ballZ(b[7], b[8]);
    cover(s);
    pocket(s);
    moveQb(s, inp);
    if (b[7] < b[8] * TIP_WINDOW && b[2] < TIP_Z && nearest(s, b[0], b[1], MAN0, SLOTS) < TIP_R) {
      emit(s, EV_TIP);
      incomplete(s);
      return s;
    }
    if (b[7] >= b[8]) resolveArrival(s);
    return s;
  }
  // Run.
  moveCarrier(s, inp);
  if (s.phase !== "run") return s;
  const c = s.carrier;
  s.ball[0] = s.x[c];
  s.ball[1] = s.y[c];
  s.ball[2] = 1;
  pursue(s);
  if (s.y[c] >= 100) return dead(s, "td"), s;
  if (s.x[c] < 0 || s.x[c] > FIELD_W) {
    emit(s, EV_OUT);
    return dead(s, "out"), s;
  }
  tackles(s);
  return s;
}

function snap(s: GameState) {
  const rv = RIVALS[s.rival];
  s.hold = rv.hold + (draw(s.rng, 0) * 2 - 1) * 0.3;
  s.phase = "live";
  s.t = 0;
  s.stats.dropbacks++;
  s.boardRev++;
  emit(s, EV_SNAP);
}

export { kickSpec };
