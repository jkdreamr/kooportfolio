import * as THREE from "three";
import { cyclists } from "../../core/moverSolids";
import { CYCLE_LOOPS, CYCLISTS, onLoop, type Placed } from "../../core/hanRiver";
import { BARS, BIKE, bikeParts, pedalAt, tube, type BikePart, type BikeTier, type V3 } from "./bikeModel";
import { bikeRoot, writeBike, type BikeLayout, type BikeMeshes, type BikeSlots, type Slot } from "./bikeMeshes";

/**
 * The Han River cyclists (core/hanRiver CYCLISTS on CYCLE_LOOPS) on road
 * bikes: wheels roll at speed / R, cranks turn, the feet stay on the pedals
 * and the hands on the grips (two-bone limbs solved each frame), and at the
 * lane ends the front steers and bike and rider lean into the turn.
 */

/** Riders and bikes are drawn at this share of the model (lane scale). */
export const CYCLIST_SCALE = 0.92;
/** The red lanes' surface (the old disc wheels' rim line). */
const LANE_Y = 0.2;
const SKIN = "#d9a77f",
  SHORTS = "#22252b";
const THIGH = 0.29,
  SHIN = 0.29,
  UPPER = 0.2,
  FORE = 0.19,
  /** Ankle above the pedal axle. */
  ANKLE = 0.045;
const HIP: V3 = [0.075, BIKE.hipY, BIKE.post[2] + 0.005];
const SHOULDER: V3 = [0.13, 0.98, 0.1];

export type Cyclist = {
  bike: BikeSlots;
  /** Per side (right +1 first): thigh, shin, shoe, upper arm, forearm. */
  limbs: Slot[][];
  steer: number;
  lean: number;
};

/** Torso, head and helmet ride with the frame (bike-local). */
function body(jersey: string, helmet: string): BikePart[] {
  const hipMid: V3 = [0, HIP[1] + 0.07, HIP[2] + 0.03],
    neck: V3 = [0, SHOULDER[1], SHOULDER[2]];
  const torso = tube(hipMid, neck, 0.14, jersey);
  torso.s = [0.24, torso.s[1] + 0.03, 0.14];
  const pelvis: BikePart = { geo: "box", p: [0, HIP[1] - 0.005, HIP[2] + 0.01], s: [0.24, 0.09, 0.16], c: SHORTS };
  return [
    torso,
    pelvis,
    { geo: "box", p: [0, 1.1, 0.15], s: [0.15, 0.16, 0.15], c: SKIN },
    { geo: "box", p: [0, 1.19, 0.14], s: [0.18, 0.07, 0.22], c: helmet },
  ];
}

export function layoutCyclists(layout: BikeLayout, tier: BikeTier): Cyclist[] {
  return CYCLISTS.map((c) => {
    const bike = layout.bike(bikeParts("road", tier, c.jersey), body(c.jersey, c.helmet));
    const unit = (colour: string) => layout.add({ geo: "box", p: [0, 0, 0], s: [1, 1, 1], c: colour });
    const limbs = [0, 1].map(() => [unit(SHORTS), unit(SKIN), unit("#f2efe8"), unit(c.jersey), unit(SKIN)]);
    return { bike, limbs, steer: 0, lean: 0 };
  });
}

const placed: Placed = { x: 0, z: 0, heading: 0 },
  ahead: Placed = { x: 0, z: 0, heading: 0 };
const root = new THREE.Matrix4(),
  local = new THREE.Matrix4(),
  out = new THREE.Matrix4(),
  rot = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  dir = new THREE.Vector3(),
  hint = new THREE.Vector3(),
  joint = new THREE.Vector3(),
  hip = new THREE.Vector3(),
  foot = new THREE.Vector3(),
  shoulder = new THREE.Vector3(),
  grip = new THREE.Vector3(),
  mid = new THREE.Vector3(),
  size = new THREE.Vector3(),
  pose = { wheel: 0, crank: 0, steer: 0 };
const HEAD = new THREE.Vector3(...BIKE.headTop),
  STEER_AXIS = HEAD.clone().sub(new THREE.Vector3(...BIKE.headBottom)).normalize();

function beam(meshes: BikeMeshes, s: Slot, a: THREE.Vector3, b: THREE.Vector3, w: number) {
  dir.subVectors(b, a);
  const length = dir.length();
  rot.setFromUnitVectors(UP, dir.multiplyScalar(1 / Math.max(1e-6, length)));
  local.compose(mid.addVectors(a, b).multiplyScalar(0.5), rot, size.set(w, length + w * 0.5, w));
  meshes.box.setMatrixAt(s.index, out.multiplyMatrices(root, local));
}
/** Two-bone limb a → joint → b, the joint bent toward `bend`. Returns joint. */
export function solveLimb(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, bend: THREE.Vector3, target: THREE.Vector3) {
  dir.subVectors(b, a);
  const d = Math.max(1e-4, Math.min(l1 + l2 - 1e-4, dir.length()));
  dir.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const lift = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  target.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize();
  return target.multiplyScalar(lift).addScaledVector(dir, along).add(a);
}
/** The ankle for crank angle `b` on `side`: just above its pedal. */
export function ankleAt(b: number, side: 1 | -1, out: THREE.Vector3) {
  return pedalAt(b, side, out).setY(out.y + ANKLE);
}
export const CYCLIST_LIMBS = { HIP, SHOULDER, THIGH, SHIN, UPPER, FORE, ANKLE } as const;

function limbs(meshes: BikeMeshes, slots: Slot[][], crank: number, steer: number) {
  const bar = BARS.road.grip;
  for (const side of [1, -1] as const) {
    const [thigh, shin, shoe, upper, fore] = slots[side === 1 ? 0 : 1];
    hip.set(side * HIP[0], HIP[1], HIP[2]);
    ankleAt(crank, side, foot);
    const knee = solveLimb(hip, foot, THIGH, SHIN, hint.set(0, 0.35, 1), joint);
    beam(meshes, thigh, hip, knee, 0.1);
    beam(meshes, shin, knee, foot, 0.075);
    // The shoe lies flat on the pedal.
    local.compose(mid.set(foot.x, foot.y - ANKLE + 0.025, foot.z + 0.02), rot.identity(), size.set(0.075, 0.05, 0.14));
    meshes.box.setMatrixAt(shoe.index, out.multiplyMatrices(root, local));
    // Hands on the grips, turned with the bars about the head tube.
    grip.set(side * bar[0], bar[1], bar[2]).sub(HEAD).applyAxisAngle(STEER_AXIS, steer).add(HEAD);
    shoulder.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    const elbow = solveLimb(shoulder, grip, UPPER, FORE, hint.set(side * 0.7, -0.6, -0.3), joint);
    beam(meshes, upper, shoulder, elbow, 0.075);
    beam(meshes, fore, elbow, grip, 0.065);
  }
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Pose every cyclist at time `t` (seconds), easing steer/lean over `dt`. */
export function poseCyclists(meshes: BikeMeshes, riders: Cyclist[], t: number, dt: number) {
  const k = CYCLIST_SCALE,
    ease = 1 - Math.exp(-6 * dt);
  for (let i = 0; i < riders.length; i++) {
    const c = CYCLISTS[i],
      rider = riders[i];
    const s = c.offset + t * c.speed;
    onLoop(CYCLE_LOOPS[c.loop], s, placed);
    // The walker collides with the bike where it is (core/moverSolids).
    cyclists.x[i] = placed.x;
    cyclists.z[i] = placed.z;
    cyclists.heading[i] = placed.heading;
    cyclists.n = Math.max(cyclists.n, i + 1);
    // Curvature from the heading a little way ahead: + turns left.
    const look = 0.6;
    onLoop(CYCLE_LOOPS[c.loop], s + look, ahead);
    const kappa = wrap(ahead.heading - placed.heading) / look;
    rider.steer += (Math.max(-0.45, Math.min(0.45, Math.atan(BIKE.frontAxle[2] * 1.7 * kappa))) - rider.steer) * ease;
    rider.lean += (Math.max(-0.32, Math.min(0.32, Math.atan((c.speed * c.speed * kappa) / 9.8))) - rider.lean) * ease;
    bikeRoot(placed.x, LANE_Y, placed.z, placed.heading, -rider.lean, k, root);
    pose.wheel = s / (BIKE.wheelR * k);
    pose.crank = -Math.PI * 2 * Math.min(1.5, 0.17 * c.speed) * t - i;
    pose.steer = rider.steer;
    writeBike(meshes, rider.bike, root, pose);
    limbs(meshes, rider.limbs, pose.crank, rider.steer);
  }
}
