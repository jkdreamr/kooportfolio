import { lookPrefs } from "./lookPrefs";
import type { WorldId } from "./worlds";
import type { ViewPose } from "../engine/view";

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
  /** The yaw W walks along. Hand turns write both; the camera's own turns
   * (auto-follow, avoidance) write `yaw` only while the same movement input
   * is held, so holding W goes straight whatever the camera does; it rejoins
   * `yaw` when the input changes (world/walkRig). */
  moveYaw: 0,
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
  /** Movement input (keys / stick, before the camera turn), and J/L. */
  ix: number;
  iz: number;
  key: number;
  /** The walker's world velocity. */
  vx: number;
  vz: number;
};
/** What the walk camera needs from the hub each frame (world/walkCam). */
export type CamCtx = {
  /** Feet position. */
  feet: P;
  /** Boom length asked for (the dolly, × the lens's scale). */
  reach: number;
  fov: number;
  /** Camera azimuth at yaw 0. */
  base: number;
  /** Nothing of the walk pose is on screen yet: start fresh. */
  snap: boolean;
  /** …from the village view (else a door, a landing or a handoff). */
  toggle: boolean;
  /** The village view's camera azimuth. */
  village: number;
  /** 0–1 seated. */
  sat: number;
};
/** Other systems shape the walk camera (riding a bike, a conversation):
 * neutral by default, reset on a scene change (world/walkCam). */
export const walkCamHints = { reachScale: 1, followGain: 1.3, followCap: 1.1, followWait: 1.2, ahead: 0.6, fovAdd: 0 };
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
  /** The walk camera (world/walkCam): writes the explore pose, returns
   * whether the figure should be hidden (boom too short to frame it). */
  cam?: (out: ViewPose, ctx: CamCtx, dt: number) => boolean;
} = {};
type P = { x: number; y: number; z: number };
type Blocked = (x: number, z: number, y: number) => boolean;
/** Boom elevation limits −36° (looking up: the camera stays at −4° and
 * the look point lifts, world/walkCam) … +50° round the 14° rest. */
export const WALK_LOOK_PITCH_MIN = (-50 * Math.PI) / 180;
export const WALK_LOOK_PITCH_MAX = (36 * Math.PI) / 180;
/** Radians per CSS pixel of drag (× sensitivity): yaw, pitch. */
export const WALK_DRAG = { mouse: [0.0035, 0.0025], touch: [0.005, 0.003], lock: [0.0022, 0.0018], pad: [0.0045, 0.0032] } as const;

/** A look step in CSS pixels (drag, swipe or locked mouse). */
export function walkLookDrag(dx: number, dy: number, kind: keyof typeof WALK_DRAG = "mouse") {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const [gx, gy] = WALK_DRAG[kind],
    s = lookPrefs.sensitivity;
  walkLook.moveYaw = walkLook.yaw = wrap(walkLook.yaw - dx * gx * s);
  walkLook.pitch = Math.max(
    WALK_LOOK_PITCH_MIN,
    Math.min(WALK_LOOK_PITCH_MAX, walkLook.pitch + dy * gy * s * (lookPrefs.invert ? -1 : 1)),
  );
  walkLook.idle = 0;
}
/** Turn by `angle` radians (+ left) by hand: the cursor follow, J/L. */
export function walkLookTurn(angle: number) {
  if (angle === 0 || !Number.isFinite(angle)) return;
  walkLook.moveYaw = walkLook.yaw = wrap(walkLook.yaw + angle);
  walkLook.idle = 0;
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
  walkLook.moveYaw = walkLook.yaw = wrap(yaw);
  walkLook.pitch = walkLook.keyRate = 0;
  walkLook.idle = 9;
  walkLook.dragging = false;
}
