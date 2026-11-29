import * as THREE from "three";
import { sculptedMaterial } from "../Surface";
import { BIKE, pedalAt, type BikeGeo, type BikeModel, type BikePart, type BikeTier } from "./bikeModel";

/**
 * Bicycles in three instanced meshes per host (box, cylinder, torus): the
 * scenery recipe's material (same program as the world's parts), module-
 * owned geometry, colours set before the first render. A layout hands out
 * instance slots; `writeBike` poses one bike's slots under a root matrix
 * without allocating (spinning wheels, turning cranks, steering).
 */

export const bikeMaterial = sculptedMaterial({ roughness: 0.88 });
const torusTube = 0.064;
export const bikeGeometry = {
  box: new THREE.BoxGeometry(),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  torus: {
    high: new THREE.TorusGeometry(1, torusTube, 4, 16),
    low: new THREE.TorusGeometry(1, torusTube, 4, 10),
  } satisfies Record<BikeTier, THREE.TorusGeometry>,
};

export type Slot = { geo: BikeGeo; index: number; local: THREE.Matrix4 };
export type BikeSlots = {
  fixed: Slot[];
  steer: Slot[];
  front: Slot[];
  rear: Slot[];
  crank: Slot[];
  pedals: [Slot, Slot];
};
export type BikeMeshes = Record<BikeGeo, THREE.InstancedMesh>;

const obj = new THREE.Object3D();
export function partMatrix(part: BikePart, out = new THREE.Matrix4()) {
  obj.position.set(...part.p);
  obj.scale.set(...part.s);
  if (part.q) obj.quaternion.set(...part.q);
  else obj.quaternion.identity();
  obj.updateMatrix();
  return out.copy(obj.matrix);
}

/** Instance bookkeeping for one host's three meshes. */
export class BikeLayout {
  counts: Record<BikeGeo, number> = { box: 0, cyl: 0, torus: 0 };
  colors: Record<BikeGeo, string[]> = { box: [], cyl: [], torus: [] };
  add(part: BikePart): Slot {
    this.colors[part.geo].push(part.c);
    return { geo: part.geo, index: this.counts[part.geo]++, local: partMatrix(part) };
  }
  bike(model: BikeModel, extra: BikePart[] = []): BikeSlots {
    const add = (parts: BikePart[]) => parts.map((part) => this.add(part));
    return {
      fixed: add([...model.fixed, ...extra]),
      steer: add(model.steer),
      front: add(model.front),
      rear: add(model.rear),
      crank: add(model.crank),
      pedals: [this.add(model.pedals[0]), this.add(model.pedals[1])],
    };
  }
  /** Colour every instance (before the first render: one program). */
  paint(meshes: BikeMeshes) {
    const color = new THREE.Color();
    for (const geo of ["box", "cyl", "torus"] as const) {
      this.colors[geo].forEach((c, i) => meshes[geo].setColorAt(i, color.set(c)));
      if (meshes[geo].instanceColor) meshes[geo].instanceColor!.needsUpdate = true;
    }
  }
}

export type BikePose = { wheel: number; crank: number; steer: number };

const AXIS_X = new THREE.Vector3(1, 0, 0);
const steerAxis = new THREE.Vector3(...BIKE.headTop).sub(new THREE.Vector3(...BIKE.headBottom)).normalize();
const headTop = new THREE.Vector3(...BIKE.headTop);
const m1 = new THREE.Matrix4(),
  m2 = new THREE.Matrix4(),
  steerM = new THREE.Matrix4(),
  group = new THREE.Matrix4(),
  out = new THREE.Matrix4(),
  v = new THREE.Vector3();

function writeGroup(meshes: BikeMeshes, slots: readonly Slot[], m: THREE.Matrix4) {
  for (const s of slots) meshes[s.geo].setMatrixAt(s.index, out.multiplyMatrices(m, s.local));
}
/** Spin about x at a pivot: base · T(pivot) · Rx(angle). */
function spinAt(base: THREE.Matrix4, pivot: readonly number[], angle: number) {
  m1.makeTranslation(pivot[0], pivot[1], pivot[2]);
  m2.makeRotationAxis(AXIS_X, angle);
  return group.multiplyMatrices(base, m1).multiply(m2);
}

/**
 * Pose one bike: `root` places bike-local space in the mesh's space. Wheels
 * turn by `pose.wheel` (forward roll), cranks by `pose.crank` (pedalAt's
 * angle), the front assembly by `pose.steer` (+ turns left).
 */
export function writeBike(meshes: BikeMeshes, slots: BikeSlots, root: THREE.Matrix4, pose: BikePose) {
  writeGroup(meshes, slots.fixed, root);
  // Steer: root · T(head) · R(axis, steer) · T(−head).
  m1.makeTranslation(headTop.x, headTop.y, headTop.z);
  m2.makeRotationAxis(steerAxis, pose.steer);
  steerM.multiplyMatrices(root, m1).multiply(m2).multiply(m1.makeTranslation(-headTop.x, -headTop.y, -headTop.z));
  writeGroup(meshes, slots.steer, steerM);
  writeGroup(meshes, slots.front, spinAt(steerM, BIKE.frontAxle, pose.wheel));
  writeGroup(meshes, slots.rear, spinAt(root, BIKE.rearAxle, pose.wheel));
  writeGroup(meshes, slots.crank, spinAt(root, BIKE.bb, -pose.crank));
  for (const side of [1, -1] as const) {
    pedalAt(pose.crank, side, v);
    group.multiplyMatrices(root, m1.makeTranslation(v.x, v.y, v.z));
    const s = slots.pedals[side === 1 ? 0 : 1];
    meshes[s.geo].setMatrixAt(s.index, out.multiplyMatrices(group, s.local));
  }
}

/** Root for a bike standing at (x, z) facing `heading`, rolled `roll`
 * about its tyre contact line (+ tips the top toward −x, the right). */
export function bikeRoot(x: number, y: number, z: number, heading: number, roll: number, scale = 1, target = new THREE.Matrix4()) {
  obj.position.set(x, y, z);
  obj.rotation.set(0, heading, roll, "YXZ");
  obj.scale.setScalar(scale);
  obj.updateMatrix();
  return target.copy(obj.matrix);
}
