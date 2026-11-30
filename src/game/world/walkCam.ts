/**
 * The walk camera's brain (lazy, with world/walkRig; pure: no DOM, no
 * allocation per frame). Hub hands it the frame's facts (CamCtx) and applies
 * the pose it writes; the rig fills `walkEnv` (solids, velocity, the path
 * ahead, the settings) each frame.
 *
 * - The pivot follows the feet on critically damped springs and leads
 *   along the (smoothed) velocity.
 * - Auto-follow swings the camera behind the travel direction (never when
 *   walking at it), suspended for a while after any look by hand. Its turns
 *   write walkLook.yaw only, so held keys keep walking straight (the latch,
 *   world/walkRig).
 * - Collision: thin solids (posts, trunks) are soft: the boom passes them,
 *   only the lens keeps out. Hard solids are cast now and 0.25 s ahead; the
 *   boom comes in fast, and goes out only once the room has lasted. The
 *   applied length is never longer than the safe one (counted as a pop).
 * - Elevation: one continuous target with a hysteresis between the rest /
 *   risen and the two lower options under a roof. Looking up past −4°
 *   keeps the camera there and lifts the look point instead.
 *
 * Hook points for other systems: walkCamHints (core/walkLook: reach, follow
 * gain / cap / wait, look-ahead, fov; a ride sets them, a scene change
 * resets them) and `walkEnv.pathAz` (any controller may steer the follow
 * direction, e.g. a bike's heading).
 */
import {
  BOOM_HIDE_DISTANCE,
  BOOM_MAX_ELEVATION,
  BOOM_MIN_DISTANCE,
  EXPLORE_LOOK_HEIGHT,
  EXPLORE_LOOK_RIGHT,
  EXPLORE_LOOK_UP,
  boomMode,
  castBoom,
  obstacleAt,
  riseFor,
  shoulderWeight,
  stepSpring,
  type Spring,
} from "../engine/boom";
import { EXPLORE_ELEVATION, EXPLORE_FOV_PORTRAIT, boomObstacleList, type ViewPose } from "../engine/view";
import { walkCamHints, walkLook, type CamCtx } from "../core/walkLook";

type Blocked = (x: number, z: number, y: number) => boolean;
type P = { x: number; y: number; z: number };
const DEG = Math.PI / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Tunables (plan PLAN_WALKVIEW2 §6). */
export const CAM = {
  /** Follow point settle (s): horizontal, vertical. */
  followXZ: 0.5,
  followY: 0.35,
  /** The velocity the follow point leads by is smoothed over this. */
  velocity: 0.3,
  /** Look-ahead at 4.6 u/s (× hints.ahead / 0.6), its cap and spring. */
  aheadMax: 0.9,
  aheadSettle: 0.8,
  /** Auto-follow: sprint cap, the ±° weight window, start ramp, dead band,
   * rate low-pass, resume ramp. */
  sprintCap: 1.6,
  full: 100 * DEG,
  none: 150 * DEG,
  ramp: 0.35,
  dead: 3 * DEG,
  smooth: 0.18,
  resume: 0.5,
  /** Boom: dolly spring, in, out (after `outWait` with `outGap` of room). */
  dolly: 0.18,
  pullIn: 0.14,
  letOut: 0.7,
  outWait: 0.25,
  outGap: 0.3,
  /** Boom slide limits, u/s (0.12 / 0.06 per 1/60 s; in scales up with a
   * sprint, which reaches walls sooner). */
  inSpeed: 7.2,
  outSpeed: 3.6,
  /** Anticipation horizon (s). */
  ahead: 0.25,
  elevSettle: 0.3,
  shoulderSettle: 0.35,
  /** Lowest boom elevation; below it the look point lifts. */
  lowest: -4 * DEG,
  /** Avoidance: gain, cap, low-pass; the collapsed swing's rate, ramp, stop
   * length, max turn per episode. */
  avoidGain: 1.6,
  avoidCap: 1.2,
  avoidSmooth: 0.25,
  swingRate: 1.6,
  swingRamp: 0.2,
  swingStop: 2.7,
  swingMax: 125 * DEG,
  /** Pitch auto-return. */
  pitchWait: 2,
  pitchRate: 0.35,
  /** Comfort: the camera's own turning never accelerates faster than this
   * (rad/s²), whatever adds up (follow, avoidance, the swing). */
  yawAccel: 4,
  /** …nor turns faster than this, all together (rad/s). */
  maxRate: 1.6,
};

/** Filled by the rig each frame (tests fill it by hand). */
export const walkEnv = {
  /** Every solid (the lens test). */
  all: (() => false) as Blocked,
  /** Hard solids only (the boom). */
  hard: (() => false) as Blocked,
  /** The look point (the crown the player stands under is ignored). */
  origin: (() => {}) as (x: number, z: number) => void,
  /** Start azimuth for a fresh view (bestClearAzimuth). */
  clear: (_target: P, preferred: number) => preferred,
  /** Pick a swing side when the boom has collapsed (whisker, wide). */
  side: (() => 0) as (target: P, azimuth: number, elevation: number, distance: number) => number,
  vx: 0,
  vz: 0,
  heading: 0,
  /** Travel azimuth along a click path (NaN: use the velocity). */
  pathAz: NaN,
  reduced: false,
  /** Settings: camera follows behind; lock mode. */
  behind: true,
  lock: false,
  talk: { active: false, x: 0, z: 0 },
};

const sp = (): Spring => ({ value: 0, velocity: 0 });
/** A spring step that lands exactly (a still camera is bit-identical). */
function spring(s: Spring, target: number, dt: number, settle: number) {
  stepSpring(s, target, dt, settle);
  if (Math.abs(s.value - target) < 1e-5 && Math.abs(s.velocity) < 1e-4) {
    s.value = target;
    s.velocity = 0;
  }
  return s.value;
}
/** Exponential ease that lands exactly. */
const ease = (from: number, to: number, dt: number, seconds: number) => {
  const next = from + (to - from) * (1 - Math.exp(-dt / Math.max(1e-3, seconds)));
  return Math.abs(next - to) < 1e-5 ? to : next;
};

/** The brain's state (exported for tests and QA). */
export const cam = {
  px: sp(),
  py: sp(),
  pz: sp(),
  ax: sp(),
  az: sp(),
  /** The walker's velocity, smoothed (what the follow point leads by). */
  vx: sp(),
  vz: sp(),
  reach: sp(),
  dist: sp(),
  elev: sp(),
  shoulder: sp(),
  soft: sp(),
  talk: sp(),
  fov: 50,
  lastX: 0,
  lastZ: 0,
  moveT: 0,
  autoRate: 0,
  avoidRate: 0,
  swingRate: 0,
  swingDir: 0,
  swingAge: 0,
  swingTurned: 0,
  swinging: false,
  squeezed: 0,
  outT: 0,
  releasing: false,
  softT: 0,
  option: 0,
  optionT: 0,
  stair: 0,
  hidden: false,
  applied: 5,
  tx: 0,
  ty: 0,
  tz: 0,
  az0: 0,
  el0: 0,
  safe: 10,
  want: 10,
  talkYaw: 0,
  pops: 0,
  cut: 0,
  yawRate: 0,
  memo: { age: 0, x: NaN, y: NaN, z: NaN, a: NaN, e: NaN, r: NaN, rest: 0, now: 0 },
};

const T = { x: 0, y: 0, z: 0 },
  A = { x: 0, y: 0, z: 0 },
  pivot = { x: 0, y: 0, z: 0 };
const lensAt = (az: number, el: number, d: number, out: P) => {
  const flat = Math.cos(el) * d;
  out.x = T.x + Math.sin(az) * flat;
  out.y = T.y + Math.sin(el) * d;
  out.z = T.z + Math.cos(az) * flat;
  return out;
};
const L = { x: 0, y: 0, z: 0 };
const PULLS = [0.3, 0.6],
  options = [0, 0, 0, 0];
const list = () => boomObstacleList();
const hardAt = (p: P) => walkEnv.hard(p.x, p.z, p.y) || obstacleAt(list(), p.x, p.z, p.y, true);
const allAt = (p: P) => walkEnv.all(p.x, p.z, p.y) || obstacleAt(list(), p.x, p.z, p.y);
/** Hard-solid boom cast. */
const cast = (target: P, az: number, el: number, d: number) => {
  boomMode.hard = true;
  const out = castBoom(target, az, el, d, walkEnv.hard);
  boomMode.hard = false;
  return out;
};

/**
 * One frame: writes the walk pose into `out` and returns whether the figure
 * should be hidden (the boom too short to frame it).
 */
export function stepWalkCam(out: ViewPose, c: CamCtx, dt: number) {
  const S = cam,
    E = walkEnv,
    H = walkCamHints,
    reduced = E.reduced,
    feet = c.feet,
    speed = Math.hypot(E.vx, E.vz),
    moving = speed > 0.3,
    sprint = speed > 6,
    portrait = c.fov >= EXPLORE_FOV_PORTRAIT,
    talk = E.talk.active;
  const snap = c.snap || Math.hypot(feet.x - S.lastX, feet.z - S.lastZ) > 3;
  S.lastX = feet.x;
  S.lastZ = feet.z;
  // --- the follow point ---
  if (snap) {
    S.vx.value = E.vx;
    S.vz.value = E.vz;
    S.vx.velocity = S.vz.velocity = 0;
    S.px.velocity = S.py.velocity = S.pz.velocity = S.ax.velocity = S.az.velocity = S.soft.velocity = 0;
    S.ax.value = S.az.value = S.soft.value = 0;
    S.px.value = feet.x;
    S.py.value = feet.y;
    S.pz.value = feet.z;
    S.autoRate = S.avoidRate = S.swingRate = S.yawRate = S.swingTurned = S.outT = S.softT = S.squeezed = S.stair = S.optionT = 0;
    S.swinging = S.releasing = false;
    S.option = 0;
    S.talk.value = talk ? 1 : 0;
    S.talk.velocity = 0;
    // Where to look from: from the village view behind the character when
    // its back is within 120° of that view (the blend carries the swing),
    // else that view's own azimuth; after a door, a landing or a handoff,
    // behind the player unless that is inside a wall.
    const back = E.heading + Math.PI;
    const preferred = c.toggle && Math.abs(wrap(back - c.village)) > 120 * DEG ? c.village : back;
    pivot.x = feet.x;
    pivot.y = feet.y + EXPLORE_LOOK_HEIGHT;
    pivot.z = feet.z;
    E.origin(feet.x, feet.z);
    const az = E.clear(pivot, preferred);
    walkLook.yaw = walkLook.moveYaw = wrap(az - c.base);
    walkLook.pitch = walkLook.keyRate = 0;
    walkLook.idle = 9;
  } else {
    const vx = spring(S.vx, E.vx, dt, CAM.velocity),
      vz = spring(S.vz, E.vz, dt, CAM.velocity);
    // (No velocity feed-forward: a turn's acceleration would come through
    // it doubled; the look-ahead covers the lag.)
    spring(S.px, feet.x, dt, CAM.followXZ);
    spring(S.pz, feet.z, dt, CAM.followXZ);
    spring(S.py, feet.y, dt, CAM.followY);
    // Look-ahead along the velocity.
    const k = reduced || speed < 1e-3 ? 0 : Math.min(H.ahead / 4.6, CAM.aheadMax / speed);
    spring(S.ax, vx * k, dt, CAM.aheadSettle);
    spring(S.az, vz * k, dt, CAM.aheadSettle);
    spring(S.talk, talk && !reduced ? 1 : 0, dt, 0.5);
  }
  // Talking: lean the pivot toward the villager.
  const tw = 0.35 * S.talk.value;
  pivot.x = S.px.value + S.ax.value + (E.talk.x - feet.x) * tw;
  pivot.y = S.py.value + EXPLORE_LOOK_HEIGHT;
  pivot.z = S.pz.value + S.az.value + (E.talk.z - feet.z) * tw;
  E.origin(pivot.x, pivot.z);
  // --- yaw: auto-follow, the talk frame, avoidance, the collapsed swing ---
  S.moveT = moving ? S.moveT + dt : 0;
  const idle = walkLook.idle;
  const azimuth = c.base + walkLook.yaw;
  let rate = 0;
  if (!snap) {
    const travel = Number.isFinite(E.pathAz) ? E.pathAz : speed > 0.5 ? Math.atan2(E.vx, E.vz) : NaN;
    const on = E.behind && !E.lock && !reduced && moving && !talk && Number.isFinite(travel);
    if (talk && !reduced) {
      // Over the player's shoulder toward the villager, at most 35° from
      // where the talk began.
      if (S.talk.value < 0.05 && S.talkYaw === 0) S.talkYaw = azimuth;
      const toward = Math.atan2(E.talk.x - feet.x, E.talk.z - feet.z) + Math.PI;
      const goal = S.talkYaw + clamp(wrap(toward - S.talkYaw), -35 * DEG, 35 * DEG);
      rate = clamp(1.6 * wrap(goal - azimuth), -0.8, 0.8);
    } else S.talkYaw = 0;
    if (on) {
      const delta = wrap(travel + Math.PI - azimuth),
        size = Math.abs(delta),
        weight = size <= CAM.full ? 1 : Math.max(0, (CAM.none - size) / (CAM.none - CAM.full)),
        cap = sprint ? Math.max(CAM.sprintCap, H.followCap) : H.followCap;
      if (size > CAM.dead)
        rate =
          clamp(H.followGain * delta, -cap, cap) *
          weight *
          Math.min(1, S.moveT / CAM.ramp) *
          clamp((idle - H.followWait) / CAM.resume, 0, 1);
    }
    S.autoRate = ease(S.autoRate, rate, dt, on || talk ? CAM.smooth : 0.08);
    if (!on && !talk && Math.abs(S.autoRate) < 0.02) S.autoRate = 0;
  }
  // --- elevation, reach ---
  S.stair = ease(S.stair, reduced ? 0 : S.py.velocity > 0.3 ? -6 * DEG : S.py.velocity < -0.3 ? 8 * DEG : 0, dt, 0.5);
  if (moving && idle > CAM.pitchWait && !reduced && walkLook.pitch !== 0) {
    const step = CAM.pitchRate * dt;
    walkLook.pitch = Math.abs(walkLook.pitch) <= step ? 0 : walkLook.pitch - Math.sign(walkLook.pitch) * step;
  }
  const raw = EXPLORE_ELEVATION + walkLook.pitch + S.stair,
    e0 = Math.max(CAM.lowest, raw),
    up = Math.max(0, CAM.lowest - raw),
    k = up / (32 * DEG);
  let reachWant = c.reach * H.reachScale * (1 - 0.35 * k) * (1 - 0.1 * c.sat);
  if (talk) reachWant = Math.min(reachWant, 4.2 + (reachWant - 4.2) * (1 - S.talk.value));
  if (snap) {
    S.reach.value = reachWant;
    S.reach.velocity = 0;
  } else spring(S.reach, reachWant, dt, CAM.dolly);
  const reach = S.reach.value;
  // --- the look target (shoulder shift and lift fade as the boom shortens) ---
  const w = shoulderWeight(snap ? reach : S.dist.value),
    side = (portrait ? 0.25 / EXPLORE_LOOK_RIGHT : 1) * S.shoulder.value,
    rx = Math.cos(azimuth),
    rz = -Math.sin(azimuth);
  T.x = pivot.x + rx * EXPLORE_LOOK_RIGHT * w * side;
  T.y = pivot.y + EXPLORE_LOOK_UP * w;
  T.z = pivot.z + rz * EXPLORE_LOOK_RIGHT * w * side;
  // Shoulder room: short rays to camera-right from the pivot and every
  // 0.6 back along the boom (a corner beside the boom would catch its side
  // ray once the look point shifts over).
  let room = 0.75;
  const bx = Math.cos(e0) * Math.sin(azimuth),
    by = Math.sin(e0),
    bz = Math.cos(e0) * Math.cos(azimuth);
  for (let back = 0; back <= Math.min(reach, 6); back += 0.6)
    for (let s = 0.05; s < room; s += 0.05) {
      A.x = pivot.x + rx * s + bx * back;
      A.y = pivot.y + by * back;
      A.z = pivot.z + rz * s + bz * back;
      if (hardAt(A)) {
        room = s;
        break;
      }
    }
  const roomy = clamp((room - 0.3) / 0.45, 0, 1);
  if (snap) {
    S.shoulder.value = roomy;
    S.shoulder.velocity = 0;
  } else spring(S.shoulder, roomy, dt, CAM.shoulderSettle);
  // --- casts (memoised while nothing moved) ---
  const m = S.memo;
  // (Re-checked every 30 frames anyway: solids that appear under a still
  // camera, trees registered late, are picked up.)
  if (snap || ++m.age > 30) m.age = 0;
  const same = m.age > 0 && m.x === T.x && m.y === T.y && m.z === T.z && m.a === azimuth && m.e === e0 && m.r === reach;
  const rest = same ? m.rest : cast(T, azimuth, e0, reach);
  // Elevation options: rest (rising as it shortens), and under a roof 8° and
  // 16° lower; switch only to one longer by 0.6 that lasts 0.2 s.
  let target = riseFor(rest, e0);
  if (rest < 3 && !same) {
    options[0] = riseFor(rest, e0);
    options[1] = e0 - 8 * DEG;
    options[2] = e0 - 16 * DEG;
    // Boxed in a corner: high over the head, looking down.
    options[3] = BOOM_MAX_ELEVATION;
    let best = S.option,
      bestLength = S.option === 0 ? rest : cast(T, azimuth, options[S.option], reach);
    for (let i = 0; i < 4; i++) {
      if (i === S.option) continue;
      const length = i === 0 ? rest : cast(T, azimuth, options[i], reach);
      if (length > bestLength + 0.6) {
        best = i;
        bestLength = length;
      }
    }
    S.optionT = best !== S.option ? S.optionT + dt : 0;
    // Boxed in (the rest boom under 1.8): rise over the head at once.
    if (S.optionT > 0.2 || snap || (best === 3 && rest < 1.8)) {
      S.option = best;
      S.optionT = 0;
    }
    target = options[S.option];
  } else if (rest >= 3) S.option = 0;
  else if (S.option) target = S.option === 3 ? BOOM_MAX_ELEVATION : e0 - 8 * DEG * S.option;
  if (snap) {
    S.elev.value = target;
    S.elev.velocity = 0;
  } else spring(S.elev, target, dt, CAM.elevSettle);
  const elevation = S.elev.value;
  let now = same && m.e === e0 && S.elev.velocity === 0 ? m.now : cast(T, azimuth, elevation, reach);
  // A look point inside a solid (the edge of a crown the player is not
  // under, for a frame) says nothing about the boom: cast from the pivot,
  // and if that is inside too, keep the last answer.
  if (!same && hardAt(T)) now = hardAt(pivot) ? S.safe : cast(pivot, azimuth, elevation, reach);
  m.x = T.x;
  m.y = T.y;
  m.z = T.z;
  m.a = azimuth;
  m.e = e0;
  m.r = reach;
  m.rest = rest;
  m.now = now;
  // Anticipation: the same boom 0.25 s ahead.
  let want = now;
  if (moving || S.yawRate !== 0) {
    A.x = T.x + E.vx * CAM.ahead;
    A.y = T.y;
    A.z = T.z + E.vz * CAM.ahead;
    // (A prediction that lands inside a solid, the walker pressing into a
    // wall, says nothing about the boom: skipped.)
    if (!hardAt(A)) want = Math.min(now, cast(A, azimuth + S.yawRate * CAM.ahead, elevation, reach));
    // …and twice as far, so a wall end sweeping onto the boom is met at the
    // slide limit instead of a cut.
    // (Along the facing: where the input is taking the walker, so a turn
    // round a wall end is seen before the velocity has come round.)
    A.x = T.x + Math.sin(E.heading) * speed * CAM.ahead * 2;
    A.z = T.z + Math.cos(E.heading) * speed * CAM.ahead * 2;
    if (!hardAt(A)) want = Math.min(want, cast(A, azimuth + S.yawRate * CAM.ahead * 2, elevation, reach));
  }
  S.safe = now;
  S.want = want;
  S.tx = T.x;
  S.ty = T.y;
  S.tz = T.z;
  S.az0 = azimuth;
  S.el0 = elevation;
  // --- avoidance and the collapsed swing (automatic yaw) ---
  S.squeezed = now < 2.5 && moving ? S.squeezed + dt : 0;
  let avoid = 0;
  if (!snap && !reduced && !E.lock) {
    if (!S.swinging && now < 1.8 && idle > 0.25 && S.swingTurned < CAM.swingMax) {
      S.swinging = true;
      S.swingAge = 0;
    }
    if (S.swinging) {
      if (--S.swingAge <= 0) {
        S.swingAge = 6;
        S.swingDir = E.side(pivot, azimuth, e0, reach);
      }
      if (now >= CAM.swingStop || idle < 0.25 || S.swingTurned >= CAM.swingMax) S.swinging = false;
    }
    if (S.squeezed > 0.4 && idle > 1 && !S.swinging) {
      const left = cast(T, azimuth + 25 * DEG, elevation, reach),
        right = cast(T, azimuth - 25 * DEG, elevation, reach);
      avoid = clamp((CAM.avoidGain * (left - right)) / Math.max(1, reach), -CAM.avoidCap, CAM.avoidCap);
    }
  } else S.swinging = false;
  if (!S.swinging && now >= CAM.swingStop) S.swingTurned = 0;
  const swingWant = S.swinging ? CAM.swingRate * S.swingDir : 0,
    ramp = (CAM.swingRate / CAM.swingRamp) * dt;
  S.swingRate += clamp(swingWant - S.swingRate, -ramp, ramp);
  S.swingTurned += Math.abs(S.swingRate * dt);
  S.avoidRate = ease(S.avoidRate, avoid, dt, CAM.avoidSmooth);
  if (avoid === 0 && Math.abs(S.avoidRate) < 0.01) S.avoidRate = 0;
  const total = clamp(S.autoRate + S.avoidRate + S.swingRate, -CAM.maxRate, CAM.maxRate),
    slew = CAM.yawAccel * dt;
  S.yawRate = Math.abs(total) < 1e-4 && Math.abs(S.yawRate) <= slew ? 0 : S.yawRate + clamp(total - S.yawRate, -slew, slew);
  if (S.yawRate !== 0) walkLook.yaw = wrap(walkLook.yaw + S.yawRate * dt);
  // --- the boom length: in fast, out slow after a pause, never past safe ---
  const d = S.dist;
  if (snap) {
    d.value = now;
    d.velocity = 0;
  } else if (want < d.value - 1e-6) {
    S.outT = 0;
    S.releasing = false;
    spring(d, want, dt, CAM.pullIn);
  } else {
    S.outT = want > d.value + CAM.outGap ? S.outT + dt : 0;
    if (S.outT > CAM.outWait) S.releasing = true;
    if (S.releasing) {
      spring(d, want, dt, CAM.letOut);
      if (d.value === want) S.releasing = false;
    } else d.velocity = 0;
  }
  // Comfort: the boom never slides faster than this (the guarantee below
  // still holds it out of walls).
  if (!snap) {
    // Faster only when a wall ahead needs it (a quick slide beats a cut).
    const inSpeed = Math.max(CAM.inSpeed * Math.max(1, speed / 4.6), (S.applied - want) / 0.15);
    d.value = clamp(d.value, S.applied - inSpeed * dt, S.applied + CAM.outSpeed * dt);
  }
  S.cut = 0;
  if (d.value > now) {
    S.cut = d.value - now;
    if (S.cut > 0.15) S.pops++;
    d.value = now;
    d.velocity = Math.min(0, d.velocity);
  }
  if (d.value < BOOM_MIN_DISTANCE) {
    d.value = BOOM_MIN_DISTANCE;
    d.velocity = Math.max(0, d.velocity);
  }
  // Soft solids: a post at the lens itself pulls it in (≤ 0.9) once it has
  // been there 0.15 s.
  let pull = 0;
  if (allAt(lensAt(azimuth, elevation, d.value, L))) {
    S.softT += dt;
    pull = 0.9;
    for (const p of PULLS)
      if (!allAt(lensAt(azimuth, elevation, Math.max(BOOM_MIN_DISTANCE, d.value - p), L))) {
        pull = p;
        break;
      }
  } else S.softT = 0;
  const softGoal = pull > 0 ? (S.softT > 0.15 ? pull : S.soft.value) : 0;
  if (snap) S.soft.value = softGoal;
  else spring(S.soft, softGoal, dt, 0.2);
  S.applied = d.value;
  let length = Math.max(BOOM_MIN_DISTANCE, d.value - Math.max(0, S.soft.value));
  // --- the pose: looking up past the lowest boom lifts the look point ---
  const ground = feet.y - 0.18 + 0.35;
  // Last guard, every frame: the lens never sits in a solid (shorter, then
  // straight over the head).
  let el = elevation;
  for (let i = 0; ; i++) {
    lensAt(azimuth, el, length, L);
    if (L.y < ground) L.y = ground;
    if (!allAt(L) || i > 40) break;
    if (length > BOOM_MIN_DISTANCE) length = Math.max(BOOM_MIN_DISTANCE, length - 0.1);
    else el = BOOM_MAX_ELEVATION;
  }
  const lift = length * Math.tan(up);
  out.target.set(T.x, T.y + lift, T.z);
  out.direction.set(L.x - T.x, L.y - T.y - lift, L.z - T.z);
  out.distance = out.direction.length();
  out.direction.multiplyScalar(1 / Math.max(1e-6, out.distance));
  const fov = c.fov + (sprint && !reduced ? 3 : 0) + H.fovAdd;
  S.fov = snap || reduced ? fov : ease(S.fov, fov, dt, 0.4 / 3);
  out.fov = S.fov;
  S.hidden = length < (S.hidden ? 1.6 : BOOM_HIDE_DISTANCE);
  return S.hidden;
}
