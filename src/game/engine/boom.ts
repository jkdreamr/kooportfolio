/**
 * The walk camera's boom collision (castBoom, clearBoom): its own module so
 * it ships in the lazy walk rig (world/walkRig), not the engine chunk. The
 * hub waits for the rig before it blends into the walk view.
 */
import * as THREE from "three";
import type { FlightObstacleBox } from "../../stage/contract";
import { EXPLORE_ELEVATION, azimuthOf, boomObstacleList, directionFor, type ViewPose } from "./view";

/** The boom's pivot above the player's feet (0.84 of the ~1.25 character
 * with its hat), the look point's lift above it and its shift to
 * screen-right (an over-the-shoulder frame). Lift and shift fade out as the
 * boom shortens, so a squeezed camera looks at the head, never past it. */
export const EXPLORE_LOOK_HEIGHT = 1.05;
export const EXPLORE_LOOK_UP = 0.35;
export const EXPLORE_LOOK_RIGHT = 0.45;
/** Boom safety limits: never closer than this to the pivot. */
export const BOOM_MIN_DISTANCE = 1.1;
/** Under this the walk view hides the player (Hub; hysteresis to 1.6). */
export const BOOM_HIDE_DISTANCE = 1.45;
/** A short boom rises toward this elevation (looks down over the head). */
export const BOOM_RISE_ELEVATION = (34 * Math.PI) / 180;
export const BOOM_MAX_ELEVATION = (50 * Math.PI) / 180;
/** Shoulder (and look-lift) weight for a boom length: 0 at the minimum. */
export const shoulderWeight = (distance: number) =>
  Math.min(1, Math.max(0, (distance - BOOM_MIN_DISTANCE) / 1.9));
/** Elevation a boom of `distance` wants: rest, rising to BOOM_RISE_ELEVATION
 * as it shortens from 3 to the minimum. */
export const riseFor = (distance: number, rest: number) =>
  Math.max(rest, rest + (BOOM_RISE_ELEVATION - rest) * Math.min(1, Math.max(0, (3 - distance) / 1.9)));
/** The explore boom follows its collision-safe length and pitch on a
 * critically damped spring that settles (to 1%) in this long: no velocity
 * jump when an obstacle appears, no cut when it goes. Pulling in is faster
 * (BOOM_PULL_SECONDS) and the applied length is clamped to the safe one, so
 * the spring may lag outward, never into a wall. */
export const BOOM_SPRING_SECONDS = 0.45;
export const BOOM_PULL_SECONDS = 0.08;
/** ωt at which a critically damped spring is within 1% of its target. */
const SPRING_SETTLE = 6.64;
export type Spring = { value: number; velocity: number };
/**
 * One step of a critically damped spring toward `target` (exact for constant
 * `target` over the step, so it is stable at any frame time).
 */
export function stepSpring(spring: Spring, target: number, dt: number, settle = BOOM_SPRING_SECONDS) {
  if (dt <= 0) return spring.value;
  const omega = SPRING_SETTLE / Math.max(1e-3, settle);
  const x = spring.value - target;
  const decay = Math.exp(-omega * dt);
  const k = spring.velocity + omega * x;
  spring.value = target + (x + k * dt) * decay;
  spring.velocity = (spring.velocity - omega * k * dt) * decay;
  return spring.value;
}
/** The boom spring: in fast, out slow. */
export const stepBoomSpring = (spring: Spring, target: number, dt: number) =>
  stepSpring(spring, target, dt, target < spring.value ? BOOM_PULL_SECONDS : BOOM_SPRING_SECONDS);

/**
 * The explore pose behind `player` (feet position), the camera on the
 * azimuth of `offset`. `distance` is the boom length, `elevation` the boom
 * angle (EXPLORE_ELEVATION unless the boom is being kept clear).
 */
export function explorePose(
  out: ViewPose,
  player: THREE.Vector3Like,
  offset: THREE.Vector3Like,
  distance: number,
  fov: number,
  elevation = EXPLORE_ELEVATION,
  /** 0–1: the shoulder shift (0 in a lane too narrow for it). */
  shoulder = 1,
) {
  const azimuth = azimuthOf(offset);
  // Screen-right of a camera looking along -direction (horizontal).
  const rightX = Math.cos(azimuth),
    rightZ = -Math.sin(azimuth);
  const w = shoulderWeight(distance),
    right = EXPLORE_LOOK_RIGHT * w * shoulder;
  out.target.set(
    player.x + rightX * right,
    player.y + EXPLORE_LOOK_HEIGHT + EXPLORE_LOOK_UP * w,
    player.z + rightZ * right,
  );
  directionFor(out.direction, azimuth, elevation);
  out.distance = distance;
  out.fov = fov;
  return out;
}

/**
 * Tree crowns (and the trunks under them) as a static spatial grid for the
 * explore boom: built once per crown-set change, queried allocation-free.
 * A crown is a sphere of radius `r` round (x, y, z); its trunk a column of
 * radius TRUNK_RADIUS from the ground up to the crown centre.
 */
export interface TreeGrid {
  cell: number;
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  /** Per cell: first index into `items` (length cols·rows + 1). */
  start: Int32Array;
  /** Crown indices, grouped by cell. */
  items: Int32Array;
  /** x, y, z, r per crown. */
  data: Float32Array;
}
/** Clearance kept round a crown and a trunk (camera near plane + leaf cards). */
export const TREE_MARGIN = 0.7;
/** With half the margin added, a trunk blocks a 0.9 m circle. */
export const TRUNK_RADIUS = 0.55;
const TREE_CELL = 4;

export function emptyTreeGrid(): TreeGrid {
  return {
    cell: TREE_CELL,
    minX: 0,
    minZ: 0,
    cols: 0,
    rows: 0,
    start: new Int32Array(1),
    items: new Int32Array(0),
    data: new Float32Array(0),
  };
}

/** Bin crowns ([x, y, z, radius] each) into a grid. Not for per-frame use. */
export function buildTreeGrid(
  crowns: readonly (readonly [number, number, number, number])[],
  cell = TREE_CELL,
): TreeGrid {
  const grid = emptyTreeGrid();
  grid.cell = cell;
  if (!crowns.length) return grid;
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  const reachOf = (r: number) => r + TREE_MARGIN;
  for (const [x, , z, r] of crowns) {
    const reach = reachOf(r);
    minX = Math.min(minX, x - reach);
    minZ = Math.min(minZ, z - reach);
    maxX = Math.max(maxX, x + reach);
    maxZ = Math.max(maxZ, z + reach);
  }
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell));
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const cellsOf = (x: number, z: number, r: number) => {
    const reach = reachOf(r);
    return [
      Math.max(0, Math.floor((x - reach - minX) / cell)),
      Math.min(cols - 1, Math.floor((x + reach - minX) / cell)),
      Math.max(0, Math.floor((z - reach - minZ) / cell)),
      Math.min(rows - 1, Math.floor((z + reach - minZ) / cell)),
    ] as const;
  };
  const counts = new Int32Array(cols * rows + 1);
  for (const [x, , z, r] of crowns) {
    const [c0, c1, r0, r1] = cellsOf(x, z, r);
    for (let row = r0; row <= r1; row++)
      for (let col = c0; col <= c1; col++) counts[row * cols + col + 1]++;
  }
  for (let i = 1; i < counts.length; i++) counts[i] += counts[i - 1];
  const items = new Int32Array(counts[counts.length - 1]);
  const fill = counts.slice(0, -1);
  const data = new Float32Array(crowns.length * 4);
  crowns.forEach(([x, y, z, r], i) => {
    data.set([x, y, z, r], i * 4);
    const [c0, c1, r0, r1] = cellsOf(x, z, r);
    for (let row = r0; row <= r1; row++)
      for (let col = c0; col <= c1; col++) items[fill[row * cols + col]++] = i;
  });
  Object.assign(grid, { minX, minZ, cols, rows, start: counts, items, data });
  return grid;
}

/**
 * Is (x, y, z) inside a crown or a trunk (with TREE_MARGIN)? Crowns whose
 * footprint covers (skipX, skipZ), i.e. the tree the player stands under,
 * are ignored: the boom leaves that crown behind the player.
 */
export function treeBlocked(
  grid: TreeGrid,
  x: number,
  z: number,
  y: number,
  skipX: number,
  skipZ: number,
  /** false: crowns only (the boom passes trunks; the lens does not). */
  trunks = true,
) {
  if (!grid.cols) return false;
  const col = Math.floor((x - grid.minX) / grid.cell),
    row = Math.floor((z - grid.minZ) / grid.cell);
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return false;
  const cellIndex = row * grid.cols + col;
  const { data, items } = grid;
  for (let i = grid.start[cellIndex]; i < grid.start[cellIndex + 1]; i++) {
    const o = items[i] * 4;
    const cx = data[o],
      cy = data[o + 1],
      cz = data[o + 2],
      reach = data[o + 3] + TREE_MARGIN;
    const sx = skipX - cx,
      sz = skipZ - cz;
    if (sx * sx + sz * sz < reach * reach) continue;
    const dx = x - cx,
      dy = y - cy,
      dz = z - cz;
    const flat = dx * dx + dz * dz;
    if (flat + dy * dy < reach * reach) return true;
    const trunk = TRUNK_RADIUS + TREE_MARGIN * 0.5;
    if (trunks && dy < 0 && flat < trunk * trunk) return true;
  }
  return false;
}

/** A box whose larger half-size is at most this (padded) is soft: a post,
 * a lamp post, a barrel. The boom passes soft solids; only the lens keeps
 * out of them (world/walkCam). */
export const SOFT_SIZE = 0.6;
/** While `hard` is set, castBoom ignores soft obstacles (walkCam sets it
 * around its boom casts). */
export const boomMode = { hard: false };
/** Is (x, y, z) inside one of `list`'s boxes? `hard`: skip the thin ones
 * (posts, lamp posts: largest half-size ≤ SOFT_SIZE), which the boom passes. */
export function obstacleAt(
  list: readonly FlightObstacleBox[],
  x: number,
  z: number,
  y: number,
  hard = false,
) {
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if ((!hard || Math.max(o[2], o[3]) > SOFT_SIZE) && y < o[4] && (o.length < 6 || y > o[5]!) && Math.abs(x - o[0]) < o[2] && Math.abs(z - o[1]) < o[3]) return true;
  }
  return false;
}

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
  blocked(x, z, y) || obstacleAt(boomObstacleList(), x, z, y, boomMode.hard);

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
