import type { FlightObstacleBox } from "../../stage/contract";
import * as THREE from "three";
import {
  TELEPHOTO_FOV,
  distanceToZoom,
  zoomToDistance,
} from "../../stage/contract";

/**
 * The two hub views as pure camera maths (no per-frame allocation).
 *
 * - diorama: the fixed three-quarter telephoto overview (fov 20) along
 *   ISLAND_CAMERA_OFFSET; its zoom is the old orthographic zoom.
 * - explore: a low third-person camera behind the player, on the same
 *   azimuth so movement input, click-to-walk and door prompts are unchanged.
 *
 * The blend between them is parametric (elevation, azimuth, target, fov and
 * log(distance·tan(fov/2)), i.e. the on-screen subject size), never a
 * position lerp: a position lerp between a far telephoto and a close wide
 * lens dolly-zooms and can dip under the ground.
 */
export interface ViewPose {
  /** Look-at point. */
  target: THREE.Vector3;
  /** Unit vector from the target to the camera. */
  direction: THREE.Vector3;
  distance: number;
  /** Vertical field of view, degrees. */
  fov: number;
}

export const makeViewPose = (): ViewPose => ({
  target: new THREE.Vector3(),
  direction: new THREE.Vector3(0, 0, 1),
  distance: 1,
  fov: TELEPHOTO_FOV,
});

export function copyViewPose(out: ViewPose, from: ViewPose) {
  out.target.copy(from.target);
  out.direction.copy(from.direction);
  out.distance = from.distance;
  out.fov = from.fov;
  return out;
}

/** Explore lens and boom (desktop / landscape). */
export const EXPLORE_FOV = 50;
/** Mobile portrait: wider lens, slightly longer boom. */
export const EXPLORE_FOV_PORTRAIT = 58;
export const EXPLORE_PORTRAIT_DISTANCE_SCALE = 1.1;
export const EXPLORE_ELEVATION = (14 * Math.PI) / 180;

export const VIEW_BLEND_SECONDS = 0.9;
export const VIEW_BLEND_SECONDS_REDUCED = 0.15;

/** Lens and boom scale for a viewport. */
export function exploreLens(width: number, height: number) {
  const portrait = width < 700 && height > width;
  return portrait
    ? { fov: EXPLORE_FOV_PORTRAIT, distanceScale: EXPLORE_PORTRAIT_DISTANCE_SCALE }
    : { fov: EXPLORE_FOV, distanceScale: 1 };
}

/**
 * The diorama pose: exactly what `aimCamera` computes for a perspective
 * camera (target, normalised offset, zoomToDistance at the lens).
 */
export function dioramaPose(
  out: ViewPose,
  look: THREE.Vector3Like,
  offset: THREE.Vector3Like,
  zoom: number,
  viewportHeight: number,
  fov = TELEPHOTO_FOV,
) {
  out.target.set(look.x, look.y, look.z);
  out.direction.set(offset.x, offset.y, offset.z).normalize();
  out.distance = zoomToDistance(zoom, Math.max(1, viewportHeight), fov);
  out.fov = fov;
  return out;
}

/** Unit direction for an azimuth (atan2(x, z) of the horizontal offset) and
 * an elevation above the horizon. */
export function directionFor(
  out: THREE.Vector3,
  azimuth: number,
  elevation: number,
) {
  const flat = Math.cos(elevation);
  return out.set(
    Math.sin(azimuth) * flat,
    Math.sin(elevation),
    Math.cos(azimuth) * flat,
  );
}

export const azimuthOf = (offset: THREE.Vector3Like) =>
  Math.atan2(offset.x, offset.z);


const halfTan = (fov: number) => Math.tan((fov * Math.PI) / 360);
const shortest = (from: number, to: number) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/**
 * Parametric mix of two poses. b = 0 returns `a` exactly (bit-identical),
 * b = 1 returns `b` exactly. In between: elevation, azimuth, target and fov
 * interpolate linearly and the framed height (distance·tan(fov/2)) log-
 * linearly, so on-screen subject size changes monotonically.
 */
export function mixView(out: ViewPose, a: ViewPose, b: ViewPose, t: number) {
  if (t <= 0) return copyViewPose(out, a);
  if (t >= 1) return copyViewPose(out, b);
  const elevationA = Math.asin(THREE.MathUtils.clamp(a.direction.y, -1, 1)),
    elevationB = Math.asin(THREE.MathUtils.clamp(b.direction.y, -1, 1));
  const azimuthA = Math.atan2(a.direction.x, a.direction.z),
    azimuthB = Math.atan2(b.direction.x, b.direction.z);
  const fov = a.fov + (b.fov - a.fov) * t;
  const sizeA = Math.log(a.distance * halfTan(a.fov)),
    sizeB = Math.log(b.distance * halfTan(b.fov));
  out.target.lerpVectors(a.target, b.target, t);
  directionFor(
    out.direction,
    azimuthA + shortest(azimuthA, azimuthB) * t,
    elevationA + (elevationB - elevationA) * t,
  );
  out.distance = Math.exp(sizeA + (sizeB - sizeA) * t) / halfTan(fov);
  out.fov = fov;
  return out;
}

/** Smootherstep, the blend curve of a view toggle. */
export function easeView(progress: number) {
  const x = Math.min(1, Math.max(0, progress));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Advance a toggle's raw progress (0 = diorama, 1 = explore) toward
 * `toward` (0 or 1). Toggling mid-blend just reverses from where it is.
 */
export function stepViewProgress(
  progress: number,
  toward: number,
  delta: number,
  seconds: number,
) {
  const step = delta / Math.max(1e-3, seconds);
  return toward > progress
    ? Math.min(toward, progress + step)
    : Math.max(toward, progress - step);
}

/**
 * Write a pose to a perspective camera, recording the equivalent old ortho
 * zoom (`userData.viewZoom`) and distance so the marker, the engine and
 * `rig.readPose` keep working in either view.
 */
export function applyViewPose(
  camera: THREE.PerspectiveCamera,
  pose: ViewPose,
  viewportHeight: number,
) {
  const { target, direction, distance } = pose;
  camera.position.set(
    target.x + direction.x * distance,
    target.y + direction.y * distance,
    target.z + direction.z * distance,
  );
  camera.lookAt(target.x, target.y, target.z);
  camera.userData.viewZoom = distanceToZoom(
    distance,
    Math.max(1, viewportHeight),
    pose.fov,
  );
  camera.userData.viewDistance = distance;
  // Walk view: a near plane that clips whatever touches the lens (NPCs,
  // thin props) instead of smearing it; the far diorama keeps its own.
  const near = Math.max(Math.min(0.3, Math.max(0.12, distance * 0.05)), distance * 0.04 - 0.5);
  const far = distance + 700;
  if (camera.fov !== pose.fov || camera.near !== near || camera.far !== far) {
    camera.fov = pose.fov;
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }
}



/** Tall props and footprints the boom must stay out of, for the current
 * world ([cx, cz, halfX, halfZ, topY(, bottomY)]); the engine sets it per
 * world, on top of whatever the caller's `blocked` test knows. */
let boomObstacles: readonly FlightObstacleBox[] = [];
export function setBoomObstacles(list: typeof boomObstacles) {
  boomObstacles = list;
}
export const boomObstacleList = () => boomObstacles;
