import * as THREE from "three";
import type { Pose } from "./locomotion";
import { SK, makeJoints, solveJoints, type JointMatrices } from "./skeleton";

/**
 * Exercise poses for the player's own Character (the Stanford gym; the same
 * maths the Korea yard does by hand): place the body, then reach the hands
 * and feet to points in the world with two-bone IK solved against the real
 * skeleton (skeleton.ts), so a bar, a handle or the floor meets the avatar
 * exactly. Station frame: the avatar's root (soles) at the origin, facing
 * +z, in world metres; `y` is world height. No allocation per frame.
 */
export const SCALE = 0.65;
/** World height of the avatar's soles (the interior walk plane). */
export const FLOOR = 0.18;
/** World height → character units above the soles. */
export const units = (y: number) => (y - FLOOR) / SCALE;
/** Where a hand holds things, past the wrist joint (character units). */
export const GRIP = 0.055;

type Num = { [K in keyof Pose]-?: Pose[K] extends number ? K : never }[keyof Pose];
export const POSE_KEYS: Num[] = [
  "bob", "sway", "lean", "bank", "hipRoll", "hipYaw", "chestPitch", "chestYaw", "chestRoll", "breath",
  "headPitch", "headYaw", "headRoll", "hipL", "hipR", "kneeL", "kneeR", "ankleL", "ankleR",
  "armL", "armR", "spreadL", "spreadR", "elbowL", "elbowR",
];
/** Zero every joint (a straight, standing body); keeps eyes, seat and talk. */
export function neutral(p: Pose) {
  for (const k of POSE_KEYS) p[k] = 0;
  p.breath = 1;
  p.walk = 0;
}

/** The station frame: root position and facing in the world. */
export const frame = { x: 0, z: 0, heading: 0 };
const base = new THREE.Matrix4(),
  rot = new THREE.Matrix4(),
  inv = new THREE.Matrix4(),
  v = new THREE.Vector3();
let joints: JointMatrices = makeJoints();
/** Station-local (metres) → world. */
export function toWorld(x: number, y: number, z: number, out: THREE.Vector3) {
  const c = Math.cos(frame.heading),
    s = Math.sin(frame.heading);
  return out.set(frame.x + x * c + z * s, y, frame.z - x * s + z * c);
}
/** World → station-local. */
export function toLocal(w: THREE.Vector3, out: THREE.Vector3) {
  const c = Math.cos(frame.heading),
    s = Math.sin(frame.heading),
    dx = w.x - frame.x,
    dz = w.z - frame.z;
  return out.set(dx * c - dz * s, w.y, dx * s + dz * c);
}

/** Solve the joint chain for `p` with its root at local (rx, rz). */
export function solveBody(p: Pose, rx = 0, rz = 0, into: JointMatrices = joints) {
  toWorld(rx, FLOOR, rz, v);
  base.makeRotationY(frame.heading).setPosition(v);
  rot.makeScale(SCALE, SCALE, SCALE);
  base.multiply(rot);
  joints = into;
  return solveJoints(p, base, into);
}
/** The last solved joints (world matrices). */
export const solved = () => joints;

const UP = SK.upperArm,
  /** Elbow to the grip point: the hand hangs straight off the forearm. */
  FORE = SK.foreArm + GRIP;
/**
 * Reach one hand's grip to the world point `t`. The rig's arm has shoulder
 * pitch (`arm`), shoulder roll (`spread`) and an elbow that always folds in
 * the shoulder's pitch plane, so the solve is closed-form: elbow from the
 * distance, roll from the sideways part, pitch from the rest. Uses the
 * chest from the last `solveBody`.
 */
export function reachArm(p: Pose, side: 1 | -1, t: THREE.Vector3) {
  inv.copy(joints.chest).invert();
  v.copy(t).applyMatrix4(inv);
  v.x -= side * SK.shoulder[0];
  v.y -= SK.shoulder[1];
  v.z -= SK.shoulder[2];
  const d = Math.min(UP + FORE - 1e-3, Math.max(0.04, v.length()));
  const cosE = (UP * UP + FORE * FORE - d * d) / (2 * UP * FORE);
  const elbow = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosE)));
  const a = UP + FORE * Math.cos(elbow),
    b = FORE * Math.sin(elbow);
  const roll = Math.asin(Math.max(-1, Math.min(1, v.x / a)));
  const c = a * Math.cos(roll);
  const pitch = Math.atan2(v.y, v.z) + Math.atan2(c, b);
  // Pitch is measured from straight down, forward positive.
  const arm = wrap(pitch);
  if (side === 1) {
    p.armL = arm;
    p.spreadL = roll;
    p.elbowL = elbow;
  } else {
    p.armR = arm;
    p.spreadR = -roll;
    p.elbowR = elbow;
  }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const THIGH = SK.thigh,
  SHIN = SK.shin;
/** Ankle joint above the sole (character units). */
export const ANKLE = SK.hip + SK.hipOff[1] - THIGH - SHIN;
/**
 * Reach one ankle to the world point `t` (sagittal: legs only pitch). The
 * knee bends forward; `toe` tilts the foot from flat (+ points the toes).
 */
export function reachLeg(p: Pose, side: 1 | -1, t: THREE.Vector3, toe = 0) {
  inv.copy(joints.pelvis).invert();
  v.copy(t).applyMatrix4(inv);
  const y = v.y - SK.hipOff[1],
    z = v.z;
  const d = Math.min(THIGH + SHIN - 1e-3, Math.max(0.05, Math.hypot(y, z)));
  const knee = Math.PI - Math.acos(clamp1((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN)));
  const alpha = Math.acos(clamp1((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)));
  const hip = Math.atan2(z, -y) + alpha;
  const ankle = p.lean - hip + knee - toe;
  if (side === 1) {
    p.hipL = hip;
    p.kneeL = knee;
    p.ankleL = ankle;
  } else {
    p.hipR = hip;
    p.kneeR = knee;
    p.ankleR = ankle;
  }
}
const clamp1 = (x: number) => Math.max(-1, Math.min(1, x));

const fk = makeJoints(),
  grip = new THREE.Vector3(0, -GRIP, 0);
/**
 * Forward kinematics: the world point a hand grips with, for pose `p` at
 * local root (rx, rz) of the current frame. Glues bars and handles to hands.
 */
export function handWorld(p: Pose, side: 1 | -1, out: THREE.Vector3, rx = 0, rz = 0) {
  const keep = joints;
  solveBody(p, rx, rz, fk);
  joints = keep;
  return out.copy(grip).applyMatrix4(side === 1 ? fk.handL : fk.handR);
}
/** The elbow of the last `handWorld` (for a forearm's direction). */
export const elbowWorld = (side: 1 | -1, out: THREE.Vector3) =>
  out.setFromMatrixPosition(side === 1 ? fk.elbowL : fk.elbowR);
/** A joint of the last `handWorld` solve. */
export const fkJoint = (name: keyof JointMatrices, out: THREE.Vector3) => out.setFromMatrixPosition(fk[name]);
