/**
 * The fixed Banner Rush camera (§1.2): fit the arena into the safe rectangle,
 * and project between tiles and CSS pixels. Pure (three.js maths only), so
 * it is unit-tested; scratch objects live at module scope (no allocation in
 * screenToTile / tileToScreen).
 */
import * as THREE from "three";

/** 1 tile = 0.5 m. */
export const ARENA_SCALE = 0.5;
export const FOV = 32;
export type Layout = "phone" | "tablet" | "wide";
export type Insets = { top: number; bottom: number; left: number; right: number };
export type CameraFit = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  near: number;
  far: number;
  /** Arena box on screen (CSS px). */
  box: { x0: number; x1: number; y0: number; y1: number };
  distanceTiles: number;
  aimZ: number;
};

export function layoutFor(width: number, height: number): Layout {
  const aspect = width / height;
  if (aspect >= 0.85) return "wide";
  return width < 600 ? "phone" : "tablet";
}

/** Height kept clear between the top bar (10 + 52 px) and the arena for the
 * tip chip, where no side margin is wide enough to hold it. */
export const TIP_LANE = { top: 66, height: 42 } as const;
/** Side margin that holds the tip chip beside the arena instead. */
const TIP_SIDE = 230;
const sideFor = (width: number, height: number) => Math.max(24, (width - height * 0.62) / 2);

const smallPhone = (width: number, height: number) => width <= 360 && height <= 700;

/** Where the tip chip goes: in the left margin beside the arena, in the lane
 * under the top bar, or (small phones, where every pixel of height is the
 * arena's) over the top bar for its few seconds. Never over the arena or tray. */
export function tipPlacement(width: number, height: number): { mode: "side"; side: number } | { mode: "lane" | "bar" } {
  const side = sideFor(width, height);
  const layout = layoutFor(width, height);
  if (layout === "wide" && side >= TIP_SIDE) return { mode: "side", side };
  return { mode: layout === "phone" && smallPhone(width, height) ? "bar" : "lane" };
}

/** Safe insets of §1.2 (without env(safe-area-inset-*), which the caller adds). */
export function safeInsets(width: number, height: number): Insets {
  const layout = layoutFor(width, height);
  const lane = TIP_LANE.top + TIP_LANE.height;
  if (layout === "phone") {
    const small = smallPhone(width, height);
    return { top: small ? 64 : lane, bottom: small ? 168 : 214, left: 2, right: 2 };
  }
  if (layout === "tablet") return { top: Math.max(84, lane), bottom: 230, left: 60, right: 60 };
  const side = sideFor(width, height);
  const top = side >= TIP_SIDE ? null : lane;
  if (height < 480) return { top: top ?? 44, bottom: 100, left: side, right: side };
  return { top: top ?? 64, bottom: 150, left: side, right: side };
}

const cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 5000);
const v = new THREE.Vector3();
const probes: [number, number, number][] = [
  [-8.4, 0, -14.6],
  [8.4, 0, -14.6],
  [-8.4, 0, 14.6],
  [8.4, 0, 14.6],
  [-6.5, 3.6, -6.5],
  [6.5, 3.6, -6.5],
  [0, 5.4, -11],
];
export const PROBES: readonly (readonly [number, number, number])[] = probes;
/** The side view (local versus) sees both Keeps and all four Lookout tops edge on. */
const sideProbes: [number, number, number][] = [...probes, [-6.5, 3.6, 6.5], [6.5, 3.6, 6.5], [0, 5.4, 11]];
let active = probes;

/** `side`: the camera on the +x side looking toward -x (the river runs top to
 * bottom on screen; side 0's half is on the left). Otherwise behind side 0. */
function place(pitch: number, dist: number, aim: number, aspect: number, side = false) {
  cam.aspect = aspect;
  cam.fov = FOV;
  if (side) {
    cam.position.set(aim + Math.cos(pitch) * dist, Math.sin(pitch) * dist, 0);
    cam.lookAt(aim, 0, 0);
  } else {
    cam.position.set(0, Math.sin(pitch) * dist, aim + Math.cos(pitch) * dist);
    cam.lookAt(0, 0, aim);
  }
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
}

const box = { x0: 0, x1: 0, y0: 0, y1: 0 };
function measure(w: number, h: number) {
  box.x0 = 1e9;
  box.x1 = -1e9;
  box.y0 = 1e9;
  box.y1 = -1e9;
  for (const p of active) {
    v.set(p[0], p[1], p[2]).project(cam);
    if (v.z > 1) return false;
    const sx = ((v.x + 1) / 2) * w,
      sy = ((1 - v.y) / 2) * h;
    if (sx < box.x0) box.x0 = sx;
    if (sx > box.x1) box.x1 = sx;
    if (sy < box.y0) box.y0 = sy;
    if (sy > box.y1) box.y1 = sy;
  }
  return true;
}
const fits = (w: number, h: number, safe: Insets) =>
  measure(w, h) && box.x0 >= safe.left && box.x1 <= w - safe.right && box.y0 >= safe.top && box.y1 <= h - safe.bottom;

/** Largest projected arena inside the safe rectangle (§1.2). Tiles in, metres out.
 * `side` (local versus) turns the table: the camera looks along -x at `pitch`. */
export function fitCamera(width: number, height: number, safe: Insets = safeInsets(width, height), opts: { side?: boolean; pitch?: number } = {}): CameraFit {
  const aspect = width / height;
  const side = !!opts.side;
  active = side ? sideProbes : probes;
  const pitch = THREE.MathUtils.degToRad(opts.pitch ?? (aspect >= 1.2 ? 56 : 58));
  let best: { dist: number; aimZ: number; area: number } | null = null;
  for (let aimZ = side ? -4 : -3; aimZ <= 4 + 1e-9; aimZ += 0.125) {
    let lo = 15,
      hi = 400;
    place(pitch, hi, aimZ, aspect, side);
    if (!fits(width, height, safe)) continue;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      place(pitch, mid, aimZ, aspect, side);
      if (fits(width, height, safe)) hi = mid;
      else lo = mid;
    }
    place(pitch, hi, aimZ, aspect, side);
    measure(width, height);
    const area = (box.x1 - box.x0) * (box.y1 - box.y0);
    if (!best || area > best.area) best = { dist: hi, aimZ, area };
  }
  const dist = best?.dist ?? 80,
    aimZ = best?.aimZ ?? 0;
  place(pitch, dist, aimZ, aspect, side);
  measure(width, height);
  active = probes;
  const s = ARENA_SCALE;
  return {
    position: [cam.position.x * s, cam.position.y * s, cam.position.z * s],
    target: side ? [aimZ * s, 0, 0] : [0, 0, aimZ * s],
    fov: FOV,
    near: 0.5,
    far: 120,
    box: { ...box },
    distanceTiles: dist,
    aimZ,
  };
}

/* ---------------------------------------------------------- projection */

/** The live pose used by screenToTile / tileToScreen (stage-local, metres). */
const pose = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
const viewport = { w: 1, h: 1, left: 0, top: 0 };
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
export const tileOut = { x: 0.5, y: 0.5, ok: false };
export const screenOut = { x: 0.5, y: 0.5 };

/** Sets the fitted pose (call after each fit; never during a scripted move). */
export function setPose(fit: CameraFit, w: number, h: number, left = 0, top = 0) {
  pose.aspect = w / h;
  pose.fov = fit.fov;
  pose.near = fit.near;
  pose.far = fit.far;
  pose.position.set(fit.position[0], fit.position[1], fit.position[2]);
  pose.lookAt(fit.target[0], fit.target[1], fit.target[2]);
  pose.updateMatrixWorld();
  pose.updateProjectionMatrix();
  viewport.w = w;
  viewport.h = h;
  viewport.left = left;
  viewport.top = top;
}

/** Client pixel → tile (floats); writes tileOut. */
export function screenToTile(clientX: number, clientY: number) {
  ndc.set(((clientX - viewport.left) / viewport.w) * 2 - 1, -((clientY - viewport.top) / viewport.h) * 2 + 1);
  ray.setFromCamera(ndc, pose);
  tileOut.ok = !!ray.ray.intersectPlane(plane, hit);
  tileOut.x = hit.x / ARENA_SCALE + 8;
  tileOut.y = hit.z / ARENA_SCALE + 14;
  return tileOut;
}

/** Tile (and height in tiles) → client pixel; writes screenOut. */
export function tileToScreen(x: number, y: number, heightTiles = 0) {
  v.set((x - 8) * ARENA_SCALE, heightTiles * ARENA_SCALE, (y - 14) * ARENA_SCALE).project(pose);
  screenOut.x = viewport.left + ((v.x + 1) / 2) * viewport.w;
  screenOut.y = viewport.top + ((1 - v.y) / 2) * viewport.h;
  return screenOut;
}

/** Size of one tile in CSS px at (x, y) (horizontal). */
export function tilePixels(x: number, y: number) {
  const a = tileToScreen(x - 0.5, y).x;
  return tileToScreen(x + 0.5, y).x - a;
}
