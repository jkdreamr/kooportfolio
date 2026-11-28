import * as THREE from "three";
import { aimCamera } from "../../engine/camera";
import { ISLAND_CAMERA_OFFSET } from "../../core/islandView";
import { TELEPHOTO_FOV } from "../../../stage/contract";


/**
 * The village camera for a hub mode that keeps the avatar (workout, ferry):
 * the usual angle, closer in, the look point eased toward `target`. The
 * Walker hands the camera over with a rig blend and damps its zoom back from
 * ours afterwards, so neither end cuts. No allocation.
 */
export class ModeCamera {
  private readonly look = new THREE.Vector3();
  /** The view direction (the village camera's unless given). */
  private readonly offset: THREE.Vector3;
  private readonly screenDown: THREE.Vector3;
  constructor(direction: THREE.Vector3Tuple = [...ISLAND_CAMERA_OFFSET]) {
    this.offset = new THREE.Vector3(...direction);
    this.screenDown = new THREE.Vector3(direction[0], 0, direction[2]).normalize();
  }
  private fresh = true;
  reset() {
    this.fresh = true;
  }
  /** `lift`: how far below screen centre the subject sits (world units). */
  frame(
    camera: THREE.Camera,
    width: number,
    height: number,
    target: THREE.Vector3Like,
    visible: number,
    dt: number,
    lift = 0,
  ) {
    const x = target.x + this.screenDown.x * lift,
      z = target.z + this.screenDown.z * lift;
    if (this.fresh) {
      this.look.set(x, target.y, z);
      this.fresh = false;
    } else {
      const k = 1 - Math.exp(-dt * 4);
      this.look.x += (x - this.look.x) * k;
      this.look.y += (target.y - this.look.y) * k;
      this.look.z += (z - this.look.z) * k;
    }
    const perspective = camera as THREE.PerspectiveCamera;
    if (perspective.isPerspectiveCamera && perspective.fov !== TELEPHOTO_FOV) {
      perspective.fov = TELEPHOTO_FOV;
      perspective.updateProjectionMatrix();
    }
    // Portrait screens are narrow: show the same width, not the same height.
    const span = width < height ? (visible * height) / Math.max(1, width) * 0.62 : visible;
    aimCamera(camera, this.look, this.offset, height / Math.max(1, span), height);
  }
}
