import { lookPrefs } from "./lookPrefs";
import type { WorldId } from "./worlds";

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Walk-view look: the camera's own yaw on top of the walk heading (0 = the
 * village view's azimuth) and a pitch on top of its rest elevation. It is
 * persistent: movement is relative to it (W walks where the camera looks).
 * Drags (WorldZoomInput), WALK_LOOK_KEYS (Hub) and the walk rig (cursor
 * follow, pointer lock) write it. + yaw turns the view left.
 */
export const walkLook = {
  yaw: 0,
  pitch: 0,
  dragging: false,
  /** Seconds since the visitor last turned the view by hand. */
  idle: 0,
  /** Key turn rate (rad/s, ramped). */
  keyRate: 0,
  /** performance.now() when pointer lock last ended (core/input ignores an
   * Escape right after it, so releasing never also pauses). */
  unlockedAt: -1e9,
};
/** What the walk rig (lazy chunk, world/walkRig) needs each frame. */
export type WalkCtx = {
  canvas: HTMLCanvasElement;
  world: WorldId;
  /** Walk view fully in, hub, world taking input, no panel or game. */
  live: boolean;
  moving: boolean;
  reduced: boolean;
};
/** Filled in by world/walkRig once its chunk loads; until then the walk
 * view works with drags and keys and the engine's own solids. */
export const walkRig: {
  step?: (dt: number, ctx: WalkCtx) => void;
  blocked?: (x: number, z: number, y: number) => boolean;
  locked?: () => boolean;
  /** Where a walk view should start looking from (engine/view castBoom). */
  clearAzimuth?: (target: P, preferred: number, distance: number, blocked: Blocked) => number;
  /** engine/boom clearBoom (collision-safe boom length and pitch). */
  clearBoom?: (
    out: { distance: number; elevation: number },
    target: P,
    azimuth: number,
    distance: number,
    blocked: Blocked,
    base?: number,
    pivot?: P,
  ) => { distance: number; elevation: number };
  /** −1, 0, +1: which way the whiskers would ease a squeezed boom. */
  whisker?: (target: P, azimuth: number, elevation: number, distance: number, blocked: Blocked, wide?: boolean) => number;
} = {};
type P = { x: number; y: number; z: number };
type Blocked = (x: number, z: number, y: number) => boolean;
/** Boom elevation limits −6° … +50° round the 14° rest (engine/view). */
export const WALK_LOOK_PITCH_MIN = (-20 * Math.PI) / 180;
export const WALK_LOOK_PITCH_MAX = (36 * Math.PI) / 180;
/** Radians per CSS pixel of drag (× sensitivity): yaw, pitch. */
export const WALK_DRAG = { mouse: [0.0035, 0.0022], touch: [0.005, 0.003], lock: [0.0022, 0.0018] } as const;
export const WALK_KEY_SPEED = 1.9;
const WALK_KEY_RAMP = 0.15;
/** Follow-assist: after this long without a hand turn, walking eases the
 * view round behind the walking heading (never when walking toward it). */
export const WALK_ASSIST_AFTER = 1;
const WALK_ASSIST_RATE = 0.9;
const WALK_ASSIST_MAX = (120 * Math.PI) / 180;

/** A look step in CSS pixels (drag, swipe or locked mouse). */
export function walkLookDrag(dx: number, dy: number, kind: keyof typeof WALK_DRAG = "mouse") {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const [gx, gy] = WALK_DRAG[kind],
    s = lookPrefs.sensitivity;
  walkLook.yaw = wrap(walkLook.yaw - dx * gx * s);
  walkLook.pitch = Math.max(
    WALK_LOOK_PITCH_MIN,
    Math.min(WALK_LOOK_PITCH_MAX, walkLook.pitch + dy * gy * s * (lookPrefs.invert ? -1 : 1)),
  );
  walkLook.idle = 0;
}
/** Turn by `angle` radians (+ left): the cursor follow. */
export function walkLookTurn(angle: number) {
  if (angle === 0 || !Number.isFinite(angle)) return;
  walkLook.yaw = wrap(walkLook.yaw + angle);
  walkLook.idle = 0;
}

/**
 * One frame: keys (-1..1, + turns the view left) with a short ramp, and
 * follow-assist toward `heading` (the walking direction, radians as
 * runtime.heading) when the player walks without turning the view.
 * `base` is the walk heading's camera azimuth at yaw 0.
 */
export function stepWalkLook(
  dt: number,
  key: number,
  moving: boolean,
  heading: number,
  base: number,
  assist = true,
) {
  const want = key * WALK_KEY_SPEED * lookPrefs.sensitivity,
    ramp = (WALK_KEY_SPEED * lookPrefs.sensitivity * dt) / WALK_KEY_RAMP;
  walkLook.keyRate += Math.max(-ramp, Math.min(ramp, want - walkLook.keyRate));
  if (walkLook.keyRate !== 0) {
    walkLook.yaw = wrap(walkLook.yaw + walkLook.keyRate * dt);
    walkLook.idle = 0;
    return;
  }
  if (walkLook.dragging) {
    walkLook.idle = 0;
    return;
  }
  walkLook.idle += dt;
  if (!assist || !moving || walkLook.idle < WALK_ASSIST_AFTER) return;
  // The camera sits behind a walker: its azimuth is the heading + π.
  const delta = wrap(heading + Math.PI - (base + walkLook.yaw));
  if (Math.abs(delta) > WALK_ASSIST_MAX) return;
  const step = WALK_ASSIST_RATE * Math.abs(Math.sin(delta)) * dt;
  walkLook.yaw = wrap(walkLook.yaw + Math.sign(delta) * Math.min(Math.abs(delta), step));
}

/**
 * Stick / key input (x right, z down the screen, as `movement()`) to a world
 * direction: the painted heading (0.83/0.55) turned by `turn`, the view's
 * yaw. Writes and returns a shared pair (no per-frame allocation).
 */
const walkDir: [number, number] = [0, 0];
/** The azimuth the painted 0.83/0.55 mapping walks W along (+ π): the walk
 * view adds the difference to the camera's own azimuth so W is exactly
 * "away from the camera" there. */
export const PAINTED_HEADING = Math.atan2(0.55, 0.83);
export function walkInput(x: number, z: number, turn: number) {
  const dx = x * 0.83 + z * 0.55,
    dz = z * 0.83 - x * 0.55,
    c = Math.cos(turn),
    s = Math.sin(turn);
  walkDir[0] = dx * c + dz * s;
  walkDir[1] = dz * c - dx * s;
  return walkDir;
}

/** Point the walk view at `yaw` (scene changes, landing, the view toggle). */
export function walkLookReset(yaw = 0) {
  walkLook.yaw = wrap(yaw);
  walkLook.pitch = walkLook.keyRate = 0;
  walkLook.idle = WALK_ASSIST_AFTER;
  walkLook.dragging = false;
}
