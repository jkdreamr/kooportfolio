/**
 * The walk view's lazy half (its own chunk; Hub calls it through
 * core/walkLook's `walkRig` hooks once it has loaded; the walk view waits
 * for it):
 * - the camera brain (world/walkCam) and the solids it tests: building
 *   footprints, tree crowns (trunks only for the lens), the camera solids
 *   grid (core/cameraSolids; thin posts are soft), the hill, the terrain;
 * - look input: two-finger trackpad scroll orbits, pinch / mouse wheel /
 *   Shift + scroll zoom (classified per burst), right drag orbits; J/L;
 * - look mode "auto" (default: the camera follows behind by itself),
 *   "follow" (steer with the mouse: the view turns toward the cursor, with
 *   guards so travelling to a button or a click-to-walk never turns it),
 *   "lock" (pointer lock, Esc / V / any panel releases);
 * - the movement latch (walkLook.moveYaw) and the player's head look;
 * - the look preferences from storage, and QA hooks.
 */
import { buildBoxGrid, boxGridBlocked, cameraSolidsFor, type BoxGrid } from "../core/cameraSolids";
import { EXPLORE_ELEVATION, azimuthOf, boomObstacleList } from "../engine/view";
import {
  BOOM_RISE_ELEVATION,
  SOFT_SIZE,
  buildTreeGrid,
  castBoom,
  clearBoom,
  emptyTreeGrid,
  obstacleAt,
  treeBlocked,
} from "../engine/boom";
import { lookPrefs } from "../core/lookPrefs";
import { loadLookPrefs, setLookPrefs } from "../core/lookPrefsStore";
import {
  walkCamHints,
  walkLook,
  walkLookDrag,
  walkLookTurn,
  walkRig,
  type WalkCtx,
} from "../core/walkLook";
import type { WorldId } from "../core/worlds";
import { doorsInWorld } from "../core/world";
import { HILL, hillCentre } from "../core/walkSurfaces";
import { terrainHeightAt } from "../core/terrain";
import { runtime, useGame } from "../core/store";
import { talkFocus, activeNpcActors } from "../core/npcState";
import { positionOf, useInteractables } from "../core/interactables";
import { dollyExplore } from "../core/worldView";
import { ISLAND_CAMERA_OFFSET } from "../core/islandCamera";
import { allCrowns, crownVersion } from "./env/foliage";
import { playerPose } from "./character/playerPose";
import { cam, stepWalkCam, walkEnv } from "./walkCam";
import { showToast } from "../ui/toasts";
import { exposeQa, qaEnabled } from "../../stage/qa";

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Follow ("steer with the mouse"): dead zone and rate curve on the
 * cursor's offset from centre, and its guards. */
export const FOLLOW = {
  dead: 0.14,
  /** Standing still, only the outer bands turn the view, after a dwell. */
  standing: 0.8,
  dwell: 0.35,
  exponent: 1.6,
  /** rad/s at the edge, × sensitivity. */
  rate: 1.8,
  /** Walking: a flatter curve and a faster edge, so a cursor at 80% turns
   * about 1.2 rad/s. */
  walkExponent: 1.1,
  walkRate: 2.3,
  /** Low-pass time constant, seconds. */
  smooth: 0.12,
  /** After a drag, follow waits this long. */
  holdAfterDrag: 0.4,
  /** A fast cursor (a trip to a button) does not steer: the gate closes
   * above `fast` px/s and reopens over `recover` s once under `slow`. */
  fast: 900,
  slow: 300,
  recover: 0.25,
  /** Only the middle of the canvas height steers (HUD rows above, below). */
  band: 0.15,
  /** After a press on the canvas: this far and this long before steering. */
  pressDistance: 60,
  pressWait: 0.6,
};
/** Turn rate (rad/s, + = toward the cursor's side, right) for a cursor at
 * `u` ∈ [−1, 1] from the canvas centre. `moving`: walking on keys / stick. */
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
 * hold. `wide` (the boom has collapsed: a door or post right behind the
 * player): look further round, ±25° to ±125°, for the nearest side whose
 * boom frames the player, and swing there (ties go right, over the
 * shoulder). */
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
export function whisker(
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
    // As the camera would: at rest, risen over the head, or level under a roof.
    const left = reachAt(target, azimuth + WHISKERS[i], elevation, distance, blocked),
      right = reachAt(target, azimuth - WHISKERS[i], elevation, distance, blocked);
    if (Math.max(left, right) >= Math.min(ROOMY, distance)) return left > right + 0.3 ? 1 : -1;
  }
  return 0;
}

// --- the solids ---
type Grids = { all: BoxGrid; hard: BoxGrid };
const grids = new Map<WorldId, Grids>();
const gridFor = (world: WorldId) => {
  let g = grids.get(world);
  if (!g) {
    const boxes = cameraSolidsFor(world);
    grids.set(
      world,
      (g = {
        all: buildBoxGrid(boxes),
        // Soft: thin, standing on the ground (posts, trunks, barrels).
        hard: buildBoxGrid(boxes.filter((b) => Math.max(b[2], b[3]) > SOFT_SIZE || b[5] > -Infinity)),
      }),
    );
  }
  return g;
};
/** Building footprints, [cx, cz, halfX, halfZ, roofY], per world. */
const doorBoxes = new Map<WorldId, readonly (readonly number[])[]>();
const doorsFor = (world: WorldId) => {
  let list = doorBoxes.get(world);
  if (!list)
    doorBoxes.set(
      world,
      (list = doorsInWorld(world).map(({ footprint, anchor }) => [
        footprint[0],
        footprint[1],
        footprint[2] + 0.4,
        footprint[3] + 0.4,
        anchor[1],
      ])),
    );
  return list;
};
const doorLists = new Map<WorldId, ReturnType<typeof doorsInWorld>>();
const doorList = (w: WorldId) => {
  let list = doorLists.get(w);
  if (!list) doorLists.set(w, (list = doorsInWorld(w)));
  return list;
};
let world: WorldId = "home";
let grid = gridFor(world);
const origin = { x: 0, z: 0 };
let treeGrid = emptyTreeGrid(),
  treeVersion = -1;
function refreshTreeGrid() {
  const version = crownVersion();
  if (version === treeVersion) return;
  treeVersion = version;
  treeGrid = buildTreeGrid(
    allCrowns().map(({ p, s }) => [p[0], p[1], p[2], Math.max(Math.abs(s[0]), Math.abs(s[1]), Math.abs(s[2]))]),
  );
}
function solid(x: number, z: number, y: number, hard: boolean) {
  const solids = doorsFor(world);
  for (let i = 0; i < solids.length; i++) {
    const [cx, cz, hx, hz, top] = solids[i];
    if (y < top && Math.abs(x - cx) < hx && Math.abs(z - cz) < hz) return true;
  }
  if (treeBlocked(treeGrid, x, z, y, origin.x, origin.z, !hard)) return true;
  if (boxGridBlocked(hard ? grid.hard : grid.all, x, z, y)) return true;
  // The stargazing hill's mound (three stacked tiers).
  const [hx, hz] = hillCentre(world);
  const r = Math.hypot(x - hx, z - hz - HILL.footZ);
  if (r < HILL.footRadius && y < (r < HILL.topRadius ? HILL.padY : r < 5.3 ? 2.05 : 1.3) + 0.1) return true;
  return terrainHeightAt(x, z, world) > y - 0.6;
}
/** Every solid (what the lens must stay out of). */
export const boomBlocked = (x: number, z: number, y: number) => solid(x, z, y, false);
/** Hard solids (what the boom stops at). */
export const boomBlockedHard = (x: number, z: number, y: number) => solid(x, z, y, true);

// --- input ---
const pointer = {
  u: 0,
  v: 0,
  x: 0,
  y: 0,
  onCanvas: false,
  buttons: 0,
  armed: false,
  rate: 0,
  hold: 0,
  wasLive: false,
  /** px moved since the last frame, and the speed gate (0–1). */
  moved: 0,
  gate: 1,
  /** Outer-band dwell (standing). */
  dwell: 0,
  /** Last press on the canvas: where, and seconds since. */
  pressX: -1e9,
  pressY: -1e9,
  pressAge: 9,
  /** Right drag in progress. */
  rdrag: false,
  rx: 0,
  ry: 0,
};
/** Wheel: the current burst's verdict and its last event time. */
const wheelState = { kind: "" as "" | "mouse" | "pad", at: -1e9 };
/** A wheel event's device (per burst: decided on its first event). */
export function wheelKind(e: Pick<WheelEvent, "deltaMode" | "deltaX" | "deltaY"> & { wheelDeltaY?: number }) {
  if (e.deltaMode !== 0) return "mouse";
  const w = e.wheelDeltaY ?? 0;
  if (e.deltaX === 0 && w !== 0 && w % 120 === 0) return "mouse";
  if (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY)) return "mouse";
  return "pad";
}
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
      const c = (v: number) => clamp(v, -150, 150);
      walkLookDrag(c(event.movementX), c(event.movementY), "lock");
      return;
    }
    if (pointer.rdrag) {
      walkLookDrag(event.clientX - pointer.rx, event.clientY - pointer.ry, "mouse");
      pointer.rx = event.clientX;
      pointer.ry = event.clientY;
    }
    pointer.onCanvas = event.target === element;
    pointer.buttons = event.buttons;
    if (!pointer.onCanvas) return;
    pointer.moved += Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const rect = element.getBoundingClientRect();
    pointer.u = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.v = (event.clientY - rect.top) / Math.max(1, rect.height);
    pointer.armed = true;
  };
  const leave = () => (pointer.onCanvas = false);
  const up = (event: PointerEvent) => {
    pointer.buttons = event.buttons;
    if (event.button === 2 && pointer.rdrag) {
      pointer.rdrag = walkLook.dragging = false;
      event.stopPropagation();
    }
  };
  // Capture phase, ahead of WorldZoomInput and the scene: in "lock" mode the
  // click that locks is consumed; a click while locked uses what is near;
  // a right press in the walk view starts a look drag.
  const press = (event: PointerEvent) => {
    pointer.buttons = event.buttons;
    if (event.target !== element) return;
    if (event.button === 2 && live) {
      event.stopPropagation();
      pointer.rdrag = walkLook.dragging = true;
      pointer.rx = event.clientX;
      pointer.ry = event.clientY;
      return;
    }
    if (event.button !== 0) return;
    pointer.pressX = event.clientX;
    pointer.pressY = event.clientY;
    pointer.pressAge = 0;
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
      showToast("Mouse capture is not available here · the camera follows you instead");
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
  // Walk view wheels never reach WorldZoomInput: a trackpad's two-finger
  // scroll looks around (both axes), pinch / a mouse wheel / Shift zooms.
  const wheel = (event: WheelEvent) => {
    if (event.target !== element || !live) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.timeStamp - wheelState.at > 150) wheelState.kind = wheelKind(event as WheelEvent & { wheelDeltaY?: number });
    wheelState.at = event.timeStamp;
    if (event.ctrlKey) dollyExplore(Math.exp(-clamp(event.deltaY, -50, 50) * 0.01));
    else if (wheelState.kind === "pad" && !event.shiftKey) {
      const c = (v: number) => clamp(v, -60, 60);
      walkLookDrag(-c(event.deltaX), -c(event.deltaY), "pad");
    } else {
      const delta = event.shiftKey && !event.deltaY ? event.deltaX : event.deltaY;
      const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1);
      dollyExplore(Math.exp(-clamp(pixels, -100, 100) * 0.003));
    }
  };
  const menu = (event: Event) => {
    if (live && event.target === element) event.preventDefault();
  };
  const lockChange = () => {
    const on = locked();
    showDot(on);
    if (!on) walkLook.unlockedAt = performance.now();
  };
  const blur = () => {
    pointer.onCanvas = false;
    pointer.buttons = 0;
    pointer.rdrag = walkLook.dragging = false;
    unlock();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerdown", press, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("wheel", wheel, { capture: true, passive: false });
  window.addEventListener("contextmenu", menu, true);
  element.addEventListener("pointerleave", leave);
  document.addEventListener("pointerlockchange", lockChange);
  document.addEventListener("pointerlockerror", () => {
    if (!lockFailed) {
      lockFailed = true;
      showToast("Mouse capture is not available here · the camera follows you instead");
    }
  });
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", blur);
}

/** The movement latch: the held input the current moveYaw belongs to. */
const latch = { x: 0, z: 0 };
/** Held keys keep their world direction while the camera turns itself; a
 * new input (over 15° from the latched one) or none rejoins the camera. */
export function stepLatch(ix: number, iz: number) {
  if (Math.hypot(ix, iz) <= 0.1) {
    walkLook.moveYaw = walkLook.yaw;
    latch.x = latch.z = 0;
    return;
  }
  const turn = Math.abs(wrap(Math.atan2(ix, iz) - Math.atan2(latch.x, latch.z)));
  if ((latch.x === 0 && latch.z === 0) || turn > (15 * Math.PI) / 180) {
    latch.x = ix;
    latch.z = iz;
    walkLook.moveYaw = walkLook.yaw;
  }
}
const head = { yaw: 0, pitch: 0 };
/** J / L: rad/s (× sensitivity), reached over KEY_RAMP s. */
export const WALK_KEY_SPEED = 1.9;
const KEY_RAMP = 0.15;

function step(dt: number, ctx: WalkCtx) {
  if (ctx.canvas !== canvas) attach(ctx.canvas);
  if (ctx.world !== world) {
    world = ctx.world;
    grid = gridFor(world);
    Object.assign(walkCamHints, HINTS);
  }
  refreshTreeGrid();
  live = ctx.live;
  // A cursor resting off-centre when the view opens does not spin it.
  if (live && !pointer.wasLive) pointer.armed = false;
  pointer.wasLive = live;
  if (!live) unlock();
  // J/L, ramped (a hand turn: writes moveYaw too).
  const sens = lookPrefs.sensitivity,
    wantKey = ctx.key * WALK_KEY_SPEED * sens,
    ramp = (WALK_KEY_SPEED * sens * dt) / KEY_RAMP;
  walkLook.keyRate += clamp(wantKey - walkLook.keyRate, -ramp, ramp);
  if (walkLook.keyRate !== 0) walkLookTurn(walkLook.keyRate * dt);
  else if (walkLook.dragging) walkLook.idle = 0;
  else walkLook.idle += dt;
  // --- Follow: the view turns toward a parked cursor while keys walk ---
  pointer.hold = walkLook.dragging || pointer.buttons ? FOLLOW.holdAfterDrag : Math.max(0, pointer.hold - dt);
  const speed = dt > 0 ? pointer.moved / dt : 0;
  pointer.moved = 0;
  pointer.gate = speed > FOLLOW.fast ? 0 : speed < FOLLOW.slow ? Math.min(1, pointer.gate + dt / FOLLOW.recover) : pointer.gate;
  pointer.pressAge += dt;
  const keyed = Math.hypot(ctx.ix, ctx.iz) > 0.1;
  pointer.dwell = Math.abs(pointer.u) > FOLLOW.standing ? pointer.dwell + dt : 0;
  const follow =
    live &&
    !locked() &&
    !ctx.reduced &&
    (lookPrefs.mode === "follow" || (lookPrefs.mode === "lock" && lockFailed)) &&
    !!hover?.matches &&
    pointer.onCanvas &&
    pointer.armed &&
    pointer.hold === 0 &&
    // Never during a click-to-walk; standing, only after a dwell out wide.
    (keyed || (!ctx.moving && pointer.dwell > FOLLOW.dwell)) &&
    pointer.v > FOLLOW.band &&
    pointer.v < 1 - FOLLOW.band &&
    pointer.pressAge > FOLLOW.pressWait &&
    Math.hypot(pointer.x - pointer.pressX, pointer.y - pointer.pressY) >= FOLLOW.pressDistance;
  const want = follow ? followRate(pointer.u, keyed, sens) * pointer.gate : 0;
  pointer.rate += (want - pointer.rate) * (1 - Math.exp(-dt / FOLLOW.smooth));
  if (!follow && Math.abs(pointer.rate) < 0.02) pointer.rate = 0;
  // + rate turns right: the walk yaw's + is left.
  if (pointer.rate !== 0) walkLookTurn(-pointer.rate * dt);
  setCursor(follow && want !== 0 ? (want > 0 ? "e-resize" : "w-resize") : "");
  // --- the latch: held keys keep their world direction while the camera
  // turns itself; a new input (or none) rejoins the camera ---
  stepLatch(ctx.ix, ctx.iz);
  // --- the camera brain's world ---
  const E = walkEnv;
  E.vx = ctx.vx;
  E.vz = ctx.vz;
  E.heading = runtime.heading;
  E.reduced = ctx.reduced;
  E.behind = lookPrefs.behind;
  E.lock = locked();
  E.talk.active = talkFocus.active;
  E.talk.x = talkFocus.x;
  E.talk.z = talkFocus.z;
  E.pathAz = pathAzimuth();
  // --- the head: what is about to be used, or where the camera looks ---
  lookTarget(dt);
}

/** Travel direction 2.5 units ahead along a click path (NaN: none). */
function pathAzimuth() {
  if (!runtime.target) return NaN;
  let x = runtime.x,
    z = runtime.z,
    left = 2.5;
  for (let i = -1; i < runtime.path.length && left > 0; i++) {
    const [tx, tz] = i < 0 ? runtime.target : runtime.path[i];
    const d = Math.hypot(tx - x, tz - z);
    if (d >= left) {
      x += ((tx - x) * left) / d;
      z += ((tz - z) * left) / d;
      left = 0;
    } else {
      x = tx;
      z = tz;
      left -= d;
    }
  }
  const dx = x - runtime.x,
    dz = z - runtime.z;
  return Math.hypot(dx, dz) < 0.3 ? NaN : Math.atan2(dx, dz);
}

function lookTarget(dt: number) {
  const x = runtime.x,
    z = runtime.z,
    facing = runtime.heading;
  let tx = NaN,
    tz = NaN,
    ty = 1,
    best = 4.5;
  const consider = (px: number, pz: number, py: number) => {
    const d = Math.hypot(px - x, pz - z);
    if (d < best && d > 0.3 && Math.abs(wrap(Math.atan2(px - x, pz - z) - facing)) < (80 * Math.PI) / 180) {
      best = d;
      tx = px;
      tz = pz;
      ty = py;
    }
  };
  const focus = useInteractables.getState().focus;
  if (talkFocus.active) consider(talkFocus.x, talkFocus.z, 1);
  else if (focus) {
    const [fx, fz] = positionOf(focus);
    consider(fx, fz, 0.6);
  } else {
    const near = useGame.getState().near;
    let door = false;
    if (near)
      for (const d of doorList(world))
        if (d.id === near) {
          consider(d.x, d.z, 1.4);
          door = true;
        }
    if (!door)
      try {
        for (const a of activeNpcActors(world)) consider(a.x, a.z, 1);
      } catch {
        /* No villagers registered for this world yet. */
      }
  }
  let yaw = 0,
    pitch = 0,
    on = false;
  if (Number.isFinite(tx)) {
    yaw = wrap(Math.atan2(tx - x, tz - z) - facing);
    pitch = Math.atan2(ty - 0.8, best);
    on = true;
  } else if (!runtime.moving && live) {
    // Standing with the camera turned 20–100° off the facing: half-way to
    // where it looks.
    const looking = wrap(azimuthOf(OFFSET) + walkLook.yaw + Math.PI - facing);
    if (Math.abs(looking) > 0.35 && Math.abs(looking) < 1.75) {
      yaw = looking / 2;
      on = true;
    }
  }
  const k = 1 - Math.exp(-6 * dt);
  head.yaw += (clamp(yaw, -1.1, 1.1) - head.yaw) * k;
  head.pitch += (clamp(pitch, -0.4, 0.4) - head.pitch) * k;
  playerPose.look = on || Math.abs(head.yaw) > 0.02 ? head : null;
}

const OFFSET = { x: ISLAND_CAMERA_OFFSET[0], y: ISLAND_CAMERA_OFFSET[1], z: ISLAND_CAMERA_OFFSET[2] };
const HINTS = { ...walkCamHints };

loadLookPrefs();
walkEnv.all = boomBlocked;
walkEnv.hard = boomBlockedHard;
walkEnv.origin = (x, z) => {
  origin.x = x;
  origin.z = z;
};
walkEnv.clear = (target, preferred) => bestClearAzimuth(target, preferred, cam.reach.value || 5, boomBlockedHard);
walkEnv.side = (target, azimuth, elevation, distance) => whisker(target, azimuth, elevation, distance, boomBlockedHard, true);
walkRig.step = step;
walkRig.blocked = boomBlocked;
walkRig.locked = locked;
walkRig.clearAzimuth = bestClearAzimuth;
walkRig.whisker = whisker;
walkRig.clearBoom = clearBoom;
walkRig.cam = stepWalkCam;

if (qaEnabled()) {
  const base = azimuthOf(OFFSET);
  exposeQa({
    look: { prefs: lookPrefs, setLookPrefs, followRate, pointer, wheel: wheelState },
    setWalkYaw: (yaw: number) => {
      walkLook.yaw = walkLook.moveYaw = yaw;
      walkLook.idle = 0;
    },
    /** Point the walk camera from azimuth `az` (target → camera). */
    setWalkAzimuth: (az: number) => {
      walkLook.yaw = walkLook.moveYaw = az - base;
      walkLook.idle = 0;
    },
    cameraSolids: (w: WorldId) => cameraSolidsFor(w),
    walkCam: () => {
      const camera = (window as unknown as { __qa: { camera?: { position: { x: number; y: number; z: number } } } }).__qa.camera;
      const p = camera?.position;
      return {
        yaw: walkLook.yaw,
        pitch: walkLook.pitch,
        distance: cam.dist.value,
        safe: cam.safe,
        elevation: cam.elev.value,
        hidden: cam.hidden,
        inSolid: p ? boomBlockedHard(p.x, p.z, p.y) || obstacleAt(boomObstacleList(), p.x, p.z, p.y, true) : null,
        softLens: p ? boomBlocked(p.x, p.z, p.y) : null,
        camera: p ? [p.x, p.y, p.z] : null,
        base,
        extra: {
          moveYaw: walkLook.moveYaw,
          reach: cam.reach.value,
          want: cam.want,
          shoulder: cam.shoulder.value,
          fov: cam.fov,
          cut: cam.cut,
          pops: cam.pops,
          autoRate: cam.autoRate,
          yawRate: cam.yawRate,
          soft: cam.soft.value,
          mode: lookPrefs.mode,
          wheel: wheelState.kind,
          vx: walkEnv.vx,
          vz: walkEnv.vz,
          T: [cam.tx, cam.ty, cam.tz, cam.az0, cam.el0],
        },
      };
    },
    /** Which part of the boom test blocks a point. */
    boomProbe: (x: number, z: number, y: number) => {
      const out: string[] = [];
      for (const [cx, cz, hx, hz, top] of doorsFor(world))
        if (y < top && Math.abs(x - cx) < hx && Math.abs(z - cz) < hz) out.push(`door ${cx},${cz}`);
      if (treeBlocked(treeGrid, x, z, y, origin.x, origin.z)) out.push("tree");
      if (boxGridBlocked(grid.all, x, z, y)) out.push(boxGridBlocked(grid.hard, x, z, y) ? "cameraSolid" : "soft");
      if (terrainHeightAt(x, z, world) > y - 0.6) out.push(`terrain ${terrainHeightAt(x, z, world).toFixed(2)}`);
      if (obstacleAt(boomObstacleList(), x, z, y)) out.push("obstacle");
      return out;
    },
  });
}
