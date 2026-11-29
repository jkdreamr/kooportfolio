/**
 * The walk view's lazy half (its own chunk; Hub calls it through
 * core/walkLook's `walkRig` hooks once it has loaded):
 * - cursor follow: the view turns toward the mouse, no button held, no
 *   capture (look mode "follow", the default);
 * - pointer lock (look mode "lock", opt-in): a click on the world captures
 *   the mouse, Esc / V / any panel releases it;
 * - the camera solids (core/cameraSolids) as a grid the boom tests;
 * - the look preferences from storage, and QA hooks.
 */
import { buildBoxGrid, boxGridBlocked, cameraSolidsFor, type BoxGrid } from "../core/cameraSolids";
import { BOOM_RISE_ELEVATION, EXPLORE_ELEVATION } from "../engine/view";
import { castBoom, clearBoom } from "../engine/boom";
import { lookPrefs } from "../core/lookPrefs";
import { loadLookPrefs, setLookPrefs } from "../core/lookPrefsStore";
import {
  walkLook,
  walkLookDrag,
  walkLookTurn,
  walkRig,
  type WalkCtx,
} from "../core/walkLook";
import type { WorldId } from "../core/worlds";
import { showToast } from "../ui/toasts";
import { exposeQa, qaEnabled } from "../../stage/qa";

/** Follow: dead zone and rate curve on the cursor's offset from centre. */
export const FOLLOW = {
  dead: 0.14,
  /** Standing still, only the outer bands turn the view. */
  standing: 0.62,
  exponent: 1.6,
  /** rad/s at the edge, × sensitivity. */
  rate: 1.8,
  /** Walking: a flatter curve and a faster edge, so a cursor at 80% turns
   * about 1.2 rad/s (it was 0.66; plan 1.0–1.6). */
  walkExponent: 1.1,
  walkRate: 2.3,
  /** Low-pass time constant, seconds. */
  smooth: 0.12,
  /** After a drag, follow waits this long. */
  holdAfterDrag: 0.4,
};
/** Turn rate (rad/s, + = toward the cursor's side, right) for a cursor at
 * `u` ∈ [−1, 1] from the canvas centre. */
export function followRate(u: number, moving: boolean, sensitivity = 1) {
  const edge = moving ? FOLLOW.dead : FOLLOW.standing,
    a = Math.min(1, Math.abs(u));
  if (a <= edge) return 0;
  return (
    Math.sign(u) *
    ((a - edge) / (1 - edge)) ** (moving ? FOLLOW.walkExponent : FOLLOW.exponent) *
    (moving ? FOLLOW.walkRate : FOLLOW.rate) *
    sensitivity
  );
}

/** Yaws tried by bestClearAzimuth, after `preferred` itself. */
const CLEAR_TRIES = [40, -40, 80, -80, 120, -120, 180].map((d) => (d * Math.PI) / 180);
/**
 * Where a walk view should start looking from: `preferred` if its boom is at
 * least `enough` long, else the first of ±40°, ±80°, ±120°, 180° that is,
 * else the longest. Deterministic; for one-off moments (toggle, landing).
 */
export function bestClearAzimuth(
  target: { x: number; y: number; z: number },
  preferred: number,
  distance: number,
  blocked: (x: number, z: number, y: number) => boolean,
  enough = 3.5,
) {
  let best = preferred,
    bestLength = castBoom(target, preferred, EXPLORE_ELEVATION, distance, blocked);
  if (bestLength >= Math.min(enough, distance)) return preferred;
  for (const turn of CLEAR_TRIES) {
    const length = castBoom(target, preferred + turn, EXPLORE_ELEVATION, distance, blocked);
    if (length >= Math.min(enough, distance)) return preferred + turn;
    if (length > bestLength + 1e-6) {
      best = preferred + turn;
      bestLength = length;
    }
  }
  return best;
}

/** Whiskers: +1 / −1 to ease the yaw toward the side with more room, 0 to
 * hold (Hub calls it while the boom is squeezed and the player walks).
 * `wide` (the boom has collapsed: a door or post right behind the player):
 * look further round, ±25° to ±125°, for the nearest side whose boom frames
 * the player, and swing there (ties go right, over the shoulder). */
const WHISKERS = [25, 55, 90, 125].map((d) => (d * Math.PI) / 180);
const ROOMY = 2.4;
const reachAt = (
  target: { x: number; y: number; z: number },
  azimuth: number,
  elevation: number,
  distance: number,
  blocked: (x: number, z: number, y: number) => boolean,
) =>
  Math.max(
    castBoom(target, azimuth, elevation, distance, blocked),
    castBoom(target, azimuth, BOOM_RISE_ELEVATION, distance, blocked),
    castBoom(target, azimuth, 0, distance, blocked),
  );
function whisker(
  target: { x: number; y: number; z: number },
  azimuth: number,
  elevation: number,
  distance: number,
  blocked: (x: number, z: number, y: number) => boolean,
  wide = false,
) {
  for (let i = 0; i < (wide ? WHISKERS.length : 1); i++) {
    if (!wide) {
      const left = castBoom(target, azimuth + WHISKERS[i], elevation, distance, blocked),
        right = castBoom(target, azimuth - WHISKERS[i], elevation, distance, blocked);
      return Math.abs(left - right) > 0.3 ? Math.sign(left - right) : 0;
    }
    // As clearBoom would: at rest, risen over the head, or level under a roof.
    const left = reachAt(target, azimuth + WHISKERS[i], elevation, distance, blocked),
      right = reachAt(target, azimuth - WHISKERS[i], elevation, distance, blocked);
    if (Math.max(left, right) >= Math.min(ROOMY, distance)) return left > right + 0.3 ? 1 : -1;
  }
  return 0;
}

const grids = new Map<WorldId, BoxGrid>();
const gridFor = (world: WorldId) => {
  let grid = grids.get(world);
  if (!grid) grids.set(world, (grid = buildBoxGrid(cameraSolidsFor(world))));
  return grid;
};
let world: WorldId = "home";
let grid = gridFor(world);

const pointer = { u: 0, onCanvas: false, buttons: 0, armed: false, rate: 0, hold: 0, wasLive: false };
const hover =
  typeof matchMedia === "function" ? matchMedia("(hover: hover) and (pointer: fine)") : null;
let canvas: HTMLCanvasElement | null = null;
let dot: HTMLElement | null = null;
let lockFailed = false;
const locked = () => !!canvas && document.pointerLockElement === canvas;

function setCursor(next: string) {
  const current = canvas?.style.cursor;
  // WorldZoomInput's own "grabbing" wins during a drag.
  if (!canvas || current === "grabbing" || current === next) return;
  canvas.style.cursor = next;
}
function unlock() {
  if (locked()) document.exitPointerLock();
}
function showDot(on: boolean) {
  if (on && !dot && canvas?.parentElement) {
    dot = document.createElement("i");
    dot.setAttribute("aria-hidden", "true");
    dot.style.cssText =
      "position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px #0008;pointer-events:none;z-index:5";
    canvas.parentElement.appendChild(dot);
  } else if (!on && dot) {
    dot.remove();
    dot = null;
  }
}

let live = false;
function attach(element: HTMLCanvasElement) {
  canvas = element;
  const move = (event: PointerEvent) => {
    if (locked()) {
      const clamp = (v: number) => Math.max(-150, Math.min(150, v));
      walkLookDrag(clamp(event.movementX), clamp(event.movementY), "lock");
      return;
    }
    pointer.onCanvas = event.target === element;
    pointer.buttons = event.buttons;
    if (!pointer.onCanvas) return;
    const rect = element.getBoundingClientRect();
    pointer.u = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.armed = true;
  };
  const leave = () => (pointer.onCanvas = false);
  const buttons = (event: PointerEvent) => (pointer.buttons = event.buttons);
  // Capture phase, ahead of WorldZoomInput and the scene: in "lock" mode the
  // click that locks is consumed; a click while locked uses what is near.
  const press = (event: PointerEvent) => {
    pointer.buttons = event.buttons;
    if (event.target !== element || event.button !== 0) return;
    if (locked()) {
      event.stopPropagation();
      event.preventDefault();
      for (const type of ["keydown", "keyup"] as const)
        window.dispatchEvent(new KeyboardEvent(type, { key: "k" }));
      return;
    }
    if (lookPrefs.mode !== "lock" || !live || lockFailed || event.pointerType !== "mouse") return;
    event.stopPropagation();
    event.preventDefault();
    const fail = () => {
      if (lockFailed) return;
      lockFailed = true;
      showToast("Mouse capture is not available here · the view follows the mouse instead");
    };
    // Some embeds neither lock nor report an error: fall back after a beat.
    window.setTimeout(() => {
      if (!locked() && !lockFailed) fail();
    }, 1500);
    try {
      const request = element.requestPointerLock({ unadjustedMovement: true }) as unknown as Promise<void> | undefined;
      request?.catch?.(() => {
        try {
          (element.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(fail);
        } catch {
          fail();
        }
      });
    } catch {
      fail();
    }
  };
  const lockChange = () => {
    const on = locked();
    showDot(on);
    if (!on) walkLook.unlockedAt = performance.now();
  };
  const blur = () => {
    pointer.onCanvas = false;
    pointer.buttons = 0;
    unlock();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerdown", press, true);
  window.addEventListener("pointerup", buttons);
  element.addEventListener("pointerleave", leave);
  document.addEventListener("pointerlockchange", lockChange);
  document.addEventListener("pointerlockerror", () => {
    if (!lockFailed) {
      lockFailed = true;
      showToast("Mouse capture is not available here · the view follows the mouse instead");
    }
  });
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", blur);
}

function step(dt: number, ctx: WalkCtx) {
  if (ctx.canvas !== canvas) attach(ctx.canvas);
  if (ctx.world !== world) {
    world = ctx.world;
    grid = gridFor(world);
  }
  live = ctx.live;
  // A cursor resting off-centre when the view opens does not spin it.
  if (live && !pointer.wasLive) pointer.armed = false;
  pointer.wasLive = live;
  if (!live) unlock();
  pointer.hold = walkLook.dragging || pointer.buttons ? FOLLOW.holdAfterDrag : Math.max(0, pointer.hold - dt);
  const follow =
    live &&
    !locked() &&
    !ctx.reduced &&
    (lookPrefs.mode === "follow" || (lookPrefs.mode === "lock" && lockFailed)) &&
    !!hover?.matches &&
    pointer.onCanvas &&
    pointer.armed &&
    pointer.hold === 0;
  const want = follow ? followRate(pointer.u, ctx.moving, lookPrefs.sensitivity) : 0;
  pointer.rate += (want - pointer.rate) * (1 - Math.exp(-dt / FOLLOW.smooth));
  if (!follow && Math.abs(pointer.rate) < 0.02) pointer.rate = 0;
  // + rate turns right: the walk yaw's + is left.
  if (pointer.rate !== 0) walkLookTurn(-pointer.rate * dt);
  setCursor(follow && want !== 0 ? (want > 0 ? "e-resize" : "w-resize") : "");
}

loadLookPrefs();
walkRig.step = step;
walkRig.blocked = (x, z, y) => boxGridBlocked(grid, x, z, y);
walkRig.locked = locked;
walkRig.clearAzimuth = bestClearAzimuth;
walkRig.whisker = whisker;
walkRig.clearBoom = clearBoom;

if (qaEnabled())
  exposeQa({
    look: { prefs: lookPrefs, setLookPrefs, followRate, pointer },
    setWalkYaw: (yaw: number) => {
      walkLook.yaw = yaw;
      walkLook.idle = 0;
    },
    cameraSolids: (w: WorldId) => cameraSolidsFor(w),
  });
