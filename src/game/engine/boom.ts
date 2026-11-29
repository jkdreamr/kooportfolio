/**
 * The walk camera's boom collision (castBoom, clearBoom): its own module so
 * it ships in the lazy walk rig (world/walkRig), not the engine chunk. The
 * hub waits for the rig before it blends into the walk view.
 */
import * as THREE from "three";
import {
  BOOM_MAX_ELEVATION,
  BOOM_MIN_DISTANCE,
  EXPLORE_ELEVATION,
  boomObstacleList,
  directionFor,
  obstacleAt,
  riseFor,
  shoulderWeight,
} from "./view";

type Blocked = (x: number, z: number, y: number) => boolean;
/** One boom sample every this many metres (thin props are not skipped). */
const BOOM_SAMPLE_SPACING = 0.25;
/** The four outer rays sit this far off the centre line (the lens's size). */
const BOOM_RAY_OFFSET = 0.3;
/** Kept between the lens and the first hit along a ray. */
const BOOM_HIT_MARGIN = 0.3;
const boomDirection = new THREE.Vector3();
const BOOM_PAD_EXIT = 0.75;
const solidAt = (blocked: Blocked, x: number, z: number, y: number) =>
  blocked(x, z, y) || obstacleAt(boomObstacleList(), x, z, y);

/** Distance along one ray to its first solid (refined by bisection), or
 * `reach` if it is clear; -1 when its origin is already inside a solid. */
function rayHit(
  ox: number,
  oy: number,
  oz: number,
  reach: number,
  blocked: Blocked,
) {
  const d = boomDirection;
  // A player at a door spot stands inside the door's padded footprint: a ray
  // that leaves that pad within BOOM_PAD_EXIT is measured from where it is
  // clear (one that stays in is the building behind them: -1).
  let clear = 0;
  while (solidAt(blocked, ox + d.x * clear, oz + d.z * clear, oy + d.y * clear))
    if ((clear += BOOM_SAMPLE_SPACING / 2) > BOOM_PAD_EXIT) return -1;
  const steps = Math.max(1, Math.ceil(reach / BOOM_SAMPLE_SPACING));
  for (let i = Math.ceil(clear / (reach / steps)) || 1; i <= steps; i++) {
    const s = (reach * i) / steps;
    if (solidAt(blocked, ox + d.x * s, oz + d.z * s, oy + d.y * s)) {
      let hit = s;
      for (let k = 0; k < 3; k++) {
        const mid = (clear + hit) / 2;
        if (solidAt(blocked, ox + d.x * mid, oz + d.z * mid, oy + d.y * mid)) hit = mid;
        else clear = mid;
      }
      return hit;
    }
    clear = s;
  }
  return reach;
}

/**
 * Longest clear boom up to `wanted` at one elevation: five rays (the centre
 * line and four offset across the lens), each marched and refined, minus a
 * margin. Continuous in the wall's distance; never under BOOM_MIN_DISTANCE.
 */
export function castBoom(
  target: THREE.Vector3Like,
  azimuth: number,
  elevation: number,
  wanted: number,
  blocked: Blocked,
) {
  directionFor(boomDirection, azimuth, elevation);
  const reach = wanted + BOOM_HIT_MARGIN;
  // Camera right (horizontal) and up (perpendicular to the boom).
  const rx = Math.cos(azimuth),
    rz = -Math.sin(azimuth);
  const sinE = Math.sin(elevation),
    ux = -sinE * Math.sin(azimuth),
    uy = Math.cos(elevation),
    uz = -sinE * Math.cos(azimuth);
  let best = rayHit(target.x, target.y, target.z, reach, blocked);
  if (best < 0) return BOOM_MIN_DISTANCE;
  for (let r = 0; r < 4; r++) {
    // Side rays at the near plane's half-width (0.2); the low ray closer
    // still, so it does not catch a bench the lens clears.
    const side = BOOM_RAY_OFFSET * (2 / 3),
      o = r < 2 ? (r & 1 ? -side : side) : r & 1 ? -BOOM_RAY_OFFSET / 2 : BOOM_RAY_OFFSET;
    const h =
      r < 2
        ? rayHit(target.x + rx * o, target.y, target.z + rz * o, reach, blocked)
        : rayHit(target.x + ux * o, target.y + uy * o, target.z + uz * o, reach, blocked);
    if (h >= 0 && h < best) best = h;
  }
  return best >= reach
    ? wanted
    : Math.max(BOOM_MIN_DISTANCE, Math.min(wanted, best - BOOM_HIT_MARGIN));
}

/**
 * Collision-safe boom for the explore camera. `blocked(x, z, y)` reports a
 * solid (building, prop, raised relief, tree) at a point; the world's tall
 * props (setBoomObstacles) are tested too. A blocked boom comes in to just
 * short of the hit (never under BOOM_MIN_DISTANCE); a short one rises toward
 * BOOM_RISE_ELEVATION, so it looks down over the head instead of into the
 * back of it. Writes `out` and returns it.
 */
export function clearBoom(
  out: { distance: number; elevation: number },
  target: THREE.Vector3Like,
  azimuth: number,
  distance: number,
  blocked: Blocked,
  /** The boom's resting pitch (the walk look tilts it). */
  base = EXPLORE_ELEVATION,
  /** The look point with no shoulder shift or lift (explorePose at the
   * minimum boom): a shorter boom looks from nearer it, so the result is
   * re-checked from there. */
  pivot?: THREE.Vector3Like,
) {
  // Called every frame: while nothing that decides the answer has moved (a
  // player standing still), reuse it instead of sampling the world again.
  // Re-checked every BOOM_MEMO_FRAMES calls anyway, so solids that appear
  // under a still camera (trees registered late) are picked up within ~0.5 s.
  const memo = boomMemo;
  if (
    ++memo.age < BOOM_MEMO_FRAMES &&
    memo.blocked === blocked &&
    memo.obstacles === boomObstacleList() &&
    memo.azimuth === azimuth &&
    memo.base === base &&
    memo.distance === distance &&
    Math.abs(memo.x - target.x) < 1e-4 &&
    Math.abs(memo.y - target.y) < 1e-4 &&
    Math.abs(memo.z - target.z) < 1e-4
  ) {
    out.distance = memo.outDistance;
    out.elevation = memo.outElevation;
    return out;
  }
  base = Math.min(BOOM_MAX_ELEVATION, base);
  out.distance = castBoom(target, azimuth, base, distance, blocked);
  out.elevation = base;
  const rise = riseFor(out.distance, base);
  if (rise > base) {
    // Squeezed: look down over the head if that is longer...
    const raised = castBoom(target, azimuth, rise, distance, blocked);
    // (Boxed in at every angle: stay at rest and look ahead, not down at
    // the ground; the player is hidden there.)
    if (raised > out.distance) {
      out.distance = raised;
      out.elevation = rise;
    }
    // ...or level under a roof (an arcade, a gate's arch, a canopy).
    const level = Math.min(base, 0);
    if (level < base) {
      const under = castBoom(target, azimuth, level, distance, blocked);
      if (under > out.distance + 0.5) {
        out.distance = under;
        out.elevation = level;
      }
    }
  }
  if (pivot && out.distance < distance) {
    const w = shoulderWeight(out.distance);
    settleTarget.x = pivot.x + (target.x - pivot.x) * w;
    settleTarget.y = pivot.y + (target.y - pivot.y) * w;
    settleTarget.z = pivot.z + (target.z - pivot.z) * w;
    out.distance = Math.min(out.distance, castBoom(settleTarget, azimuth, out.elevation, out.distance, blocked));
  }
  memo.age = 0;
  memo.base = base;
  memo.blocked = blocked;
  memo.obstacles = boomObstacleList();
  memo.azimuth = azimuth;
  memo.distance = distance;
  memo.x = target.x;
  memo.y = target.y;
  memo.z = target.z;
  memo.outDistance = out.distance;
  memo.outElevation = out.elevation;
  return out;
}
const settleTarget = { x: 0, y: 0, z: 0 };
const BOOM_MEMO_FRAMES = 30;
const boomMemo = {
  age: 0,
  blocked: null as Blocked | null,
  obstacles: null as unknown,
  azimuth: NaN,
  base: NaN,
  distance: NaN,
  x: NaN,
  y: NaN,
  z: NaN,
  outDistance: 0,
  outElevation: 0,
};
/** Forget the cached boom (tests; the world's solids changed under it). */
export function resetBoomMemo() {
  boomMemo.blocked = null;
}
