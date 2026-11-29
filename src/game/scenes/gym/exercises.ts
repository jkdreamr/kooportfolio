import * as THREE from "three";
import type { Pose } from "../../world/character/locomotion";
import { createGait, stepGait } from "../../world/character/locomotion";
import {
  ANKLE,
  FLOOR,
  SCALE,
  frame,
  neutral,
  reachArm,
  reachLeg,
  solveBody,
  units,
} from "../../world/character/exercisePose";

/**
 * Every exercise in the Stanford gym: which station it is done at, how long
 * one rep's motion takes, what it is counted in, and its pose. A pose is
 * written in the exercise's own frame (the avatar's root at the origin,
 * facing +z, world metres; `at`/`turn` place that frame on the station):
 * it sets the body (height, lean, chest, head), where the root sits, and
 * the points the hands and feet reach for; exercisePose's IK does the rest.
 * Families share helpers, so 64 exercises are a table plus a dozen motions.
 */
export type Unit = "rep" | "stride" | "stroke" | "breath" | "skip";
export type Implement = "bar" | "db" | "db1" | "kb" | "ball" | "cable" | "none";
export type Ctx = {
  p: Pose;
  /** Rep height 0 → 1 → 0. */
  t: number;
  /** Rep progress 0 → 1 (0 at rest), for cycles and compound moves. */
  ph: number;
  /** This rep is an odd one (alternating sides). */
  odd: boolean;
  now: number;
  dt: number;
  /** The root's offset in the exercise frame (metres). */
  root: THREE.Vector3;
  hand: [THREE.Vector3 | null, THREE.Vector3 | null];
  foot: [THREE.Vector3 | null, THREE.Vector3 | null];
  toe: [number, number];
  /** Dumbbells: their handles run side to side (x) or front to back (z). */
  axis: "x" | "z";
};
export type Exercise = {
  id: string;
  name: string;
  station: string;
  repMs: number;
  unit: Unit;
  hold: Implement;
  at?: [number, number];
  turn?: number;
  pose: (c: Ctx) => void;
};

// --- shared vectors (no allocation per frame) ---------------------------
const HL = new THREE.Vector3(),
  HR = new THREE.Vector3(),
  FL = new THREE.Vector3(),
  FR = new THREE.Vector3(),
  sh = new THREE.Vector3(),
  shR = new THREE.Vector3(),
  w = new THREE.Vector3();
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** Phase window: 0 before `a`, 1 after `b`, eased between. */
const win = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));
/** Body origin (the hips) at world height `y`. */
const hips = (p: Pose, y: number) => (p.bob = units(y) - 0.8);
/** Sole-to-ankle height: an ankle target on a surface at `y`. */
const ON = ANKLE * SCALE;
const FOOT_X = 0.06;
const hands = (c: Ctx, x: number, y: number, z: number, x2 = -x, y2 = y, z2 = z) => {
  c.hand[0] = HL.set(x, y, z);
  c.hand[1] = HR.set(x2, y2, z2);
};
const feet = (c: Ctx, y = FLOOR, z = 0, y2 = y, z2 = z, toe = 0, toe2 = toe) => {
  c.foot[0] = FL.set(FOOT_X, y + ON, z);
  c.foot[1] = FR.set(-FOOT_X, y2 + ON, z2);
  c.toe[0] = toe;
  c.toe[1] = toe2;
};
/** A point on the body (chest frame, character units) in the exercise frame. */
function onChest(c: Ctx, x: number, y: number, z: number, out: THREE.Vector3) {
  const j = solveBody(c.p, c.root.x, c.root.z);
  out.set(x, y, z).applyMatrix4(j.chest);
  return local(out);
}
function onPelvis(c: Ctx, x: number, y: number, z: number, out: THREE.Vector3) {
  const j = solveBody(c.p, c.root.x, c.root.z);
  out.set(x, y, z).applyMatrix4(j.pelvis);
  return local(out);
}
/** World → exercise frame, in place. */
function local(v: THREE.Vector3) {
  const co = Math.cos(frame.heading),
    si = Math.sin(frame.heading),
    dx = v.x - frame.x,
    dz = v.z - frame.z;
  return v.set(dx * co - dz * si, v.y, dx * si + dz * co);
}
/** The shoulders (exercise frame) for the body as set so far. */
function shoulders(c: Ctx) {
  const j = solveBody(c.p, c.root.x, c.root.z);
  local(sh.setFromMatrixPosition(j.shoulderL));
  local(shR.setFromMatrixPosition(j.shoulderR));
  return sh;
}
/** Mid-point between the shoulders (exercise frame). */
function shoulderMid(c: Ctx) {
  shoulders(c);
  return w.copy(sh).add(shR).multiplyScalar(0.5);
}
/** A hand on a circle about its shoulder: angle `a` from straight down,
 * swung forward, or out to the side by the fraction `sideways`, radius `r`. */
function swing(c: Ctx, i: 0 | 1, a: number, r: number, sideways = 0, out = i ? HR : HL) {
  const s = i ? shR : sh,
    sign = i ? -1 : 1;
  const h = Math.sin(a) * r,
    side = sideways * (Math.PI / 2);
  out.set(s.x + sign * h * Math.sin(side), s.y - Math.cos(a) * r, s.z + h * Math.cos(side));
  c.hand[i] = out;
}
/** A curl: the upper arm hangs (elbow at its side), the forearm folds up. */
function curl(c: Ctx, i: 0 | 1, a: number, upper = 0) {
  const s = i ? shR : sh,
    out = i ? HR : HL,
    sign = i ? -1 : 1;
  const ex = s.x + sign * 0.012,
    ey = s.y - 0.172 * Math.cos(upper),
    ez = s.z + 0.172 * Math.sin(upper) + 0.02;
  out.set(ex, ey - 0.17 * Math.cos(a + upper), ez + 0.17 * Math.sin(a + upper));
  c.hand[i] = out;
}

// --- families --------------------------------------------------------------
/** Standing tall, feet under the hips. */
function stand(c: Ctx, knee = 0) {
  hips(c.p, FLOOR + 0.52 - knee * 0.06);
  feet(c);
}
/** On the back on a bench top at `top` (head toward −z). */
function supine(c: Ctx, top: number) {
  c.p.lean = -Math.PI / 2;
  hips(c.p, top + 0.078);
  c.p.headPitch = 0.12;
}
/** Seated on a seat top at `top`, leaning `lean`. */
function seated(c: Ctx, top: number, lean = -0.1, footZ = 0.3, footY = FLOOR) {
  c.p.lean = lean;
  hips(c.p, top + 0.072);
  feet(c, footY, footZ);
}
/** A squat to depth `d` (0 standing, 1 thighs level) with lean and hips back. */
function squat(c: Ctx, d: number, lean: number, back: number) {
  hips(c.p, mix(FLOOR + 0.52, FLOOR + 0.27, d));
  c.p.lean = lean * d;
  c.root.z = -back * d;
  c.p.headPitch = -0.35 * c.p.lean;
  feet(c);
}
/** A hip hinge: knees soft, chest toward the floor. */
function hinge(c: Ctx, d: number, lean: number, knee = 0.1) {
  hips(c.p, FLOOR + 0.515 - knee * 0.1 - d * 0.03);
  c.p.lean = lean * d;
  c.root.z = -0.11 * Math.sin(c.p.lean);
  c.p.headPitch = -0.55 * c.p.lean;
  feet(c);
}
/** A barbell hanging from straight arms below the shoulders, at depth z. */
function hang(c: Ctx, width: number, z: number, bend = 0) {
  const m = shoulderMid(c);
  const r = 0.36 - bend,
    dx = width - 0.133;
  const y = m.y - Math.sqrt(Math.max(0, r * r - dx * dx - (z - m.z) ** 2));
  hands(c, width, Math.max(FLOOR + 0.15, y), z);
}
/** Prone, a straight body from the ankles at toeZ, `b` radians above level. */
function plankLine(c: Ctx, b: number, toeZ = -0.55) {
  const len = 0.47,
    ankle = FLOOR + 0.07;
  c.p.lean = Math.PI / 2 - b;
  hips(c.p, ankle + len * Math.sin(b));
  c.root.z = toeZ + len * Math.cos(b);
  feet(c, ankle - ON, toeZ, ankle - ON, toeZ, 1.25 - b, 1.25 - b);
}
/** Hands flat under the shoulders on a surface at `y`. */
function palms(c: Ctx, y = FLOOR + 0.02, ahead = 0.02, width = 0.17) {
  shoulders(c);
  hands(c, width, y, sh.z + ahead, -width, y, shR.z + ahead);
}
/** Keyframed whole-body moves: [phase, hipY, lean, rootZ] rows. */
function keys(c: Ctx, rows: number[][], ph: number) {
  let i = 0;
  while (i < rows.length - 2 && ph > rows[i + 1][0]) i++;
  const a = rows[i],
    b = rows[i + 1];
  const u = smooth(clamp01((ph - a[0]) / Math.max(1e-6, b[0] - a[0])));
  hips(c.p, mix(a[1], b[1], u));
  c.p.lean = mix(a[2], b[2], u);
  c.root.z = mix(a[3], b[3], u);
  return u;
}

const PI = Math.PI;
const gait = createGait(7);
const gaitOptions = {};

// prettier-ignore
const LIST: [string, string, string, number, Unit, Implement, (c: Ctx) => void, [number, number]?, number?][] = [
  // Flat bench: feet up on the bench end, bar or dumbbells over the chest.
  ["bench-press", "Bench press", "flatbench", 1500, "rep", "bar", (c) => {
    supine(c, 0.46); feet(c, 0.46, 0.33);
    const m = shoulderMid(c);
    hands(c, 0.2, m.y + mix(0.33, 0.115, c.t), m.z + mix(0.02, 0.07, c.t));
  }],
  ["db-fly", "Dumbbell flyes", "flatbench", 1700, "rep", "db", (c) => {
    supine(c, 0.46); feet(c, 0.46, 0.33); c.axis = "z";
    shoulders(c);
    // Arms near straight: the rig's elbow folds forward, so wide means long.
    const a = mix(0.1, 1.12, c.t);
    for (const i of [0, 1] as const) {
      const s = i ? shR : sh, out = i ? HR : HL;
      out.set(s.x + (i ? -1 : 1) * Math.sin(a) * 0.355, s.y + Math.cos(a) * 0.355, s.z + 0.03);
      c.hand[i] = out;
    }
  }],
  ["skull-crusher", "Skull crushers", "flatbench", 1500, "rep", "bar", (c) => {
    supine(c, 0.46); feet(c, 0.46, 0.33);
    const m = shoulderMid(c), a = mix(0.05, 1.45, c.t);
    // Upper arms stay tipped toward the head; the forearms hinge.
    const ex = m.z - 0.06, ey = m.y + 0.165;
    hands(c, 0.085, ey + 0.17 * Math.cos(a), ex - 0.17 * Math.sin(a) + 0.02);
  }],
  // Incline bench: reclined 50 degrees, feet on the floor.
  ["incline-press", "Incline press", "incline", 1500, "rep", "bar", (c) => {
    seated(c, 0.46, -0.87, 0.34);
    const m = shoulderMid(c);
    hands(c, 0.19, m.y + mix(0.33, 0.1, c.t), m.z + mix(0.02, 0.1, c.t));
  }],
  ["incline-curl", "Incline dumbbell curl", "incline", 1500, "rep", "db", (c) => {
    seated(c, 0.46, -0.87, 0.34);
    shoulders(c);
    curl(c, 0, mix(0.08, 2.15, c.t));
    curl(c, 1, mix(0.08, 2.15, c.t));
  }],
  // Machines on the left wall.
  ["chest-press", "Chest press", "chestpress", 1500, "rep", "none", (c) => {
    seated(c, 0.46, -0.1);
    const m = shoulderMid(c);
    hands(c, 0.19, m.y - 0.07, m.z + mix(0.12, 0.31, c.t));
  }],
  ["machine-fly", "Machine flyes", "pecdeck", 1600, "rep", "none", (c) => {
    seated(c, 0.46, -0.1);
    shoulders(c);
    const a = mix(1.2, 0.16, c.t);
    for (const i of [0, 1] as const) {
      const s = i ? shR : sh, out = i ? HR : HL;
      out.set(s.x + (i ? -1 : 1) * Math.sin(a) * 0.35, s.y - 0.04, s.z + Math.cos(a) * 0.35);
      c.hand[i] = out;
    }
  }],
  ["reverse-fly", "Reverse flyes", "pecdeck", 1600, "rep", "none", (c) => {
    seated(c, 0.46, 0.08);
    shoulders(c);
    const a = mix(0.18, 1.2, c.t);
    for (const i of [0, 1] as const) {
      const s = i ? shR : sh, out = i ? HR : HL;
      out.set(s.x + (i ? -1 : 1) * Math.sin(a) * 0.355, s.y - 0.03, s.z + Math.cos(a) * 0.355);
      c.hand[i] = out;
    }
  }, [0, -0.1], PI],
  ["shoulder-press", "Shoulder press", "shoulderpress", 1500, "rep", "none", (c) => {
    seated(c, 0.46, -0.1);
    const m = shoulderMid(c);
    // Elbows out at shoulder height, forearms up; then straight overhead.
    hands(c, mix(0.3, 0.15, c.t), m.y + mix(0.18, 0.33, c.t), m.z + 0.04);
  }],
  ["lat-pulldown", "Lat pulldown", "latpull", 1600, "rep", "none", (c) => {
    seated(c, 0.48, -0.14 - 0.08 * c.t, 0.24);
    c.p.headPitch = -0.12;
    const m = shoulderMid(c);
    hands(c, mix(0.25, 0.2, c.t), m.y + mix(0.31, 0.12, c.t), m.z + mix(0.03, 0.16, c.t));
  }],
  ["seated-row", "Seated row", "cablerow", 1700, "stroke", "none", (c) => {
    seated(c, 0.36, mix(0.32, -0.1, c.t), 0.44, 0.27);
    c.toe[0] = c.toe[1] = -0.5;
    const m = shoulderMid(c);
    hands(c, 0.05, mix(m.y - 0.16, m.y - 0.3, c.t), mix(m.z + 0.34, m.z + 0.14, c.t));
  }],
  ["pushdown", "Tricep pushdown", "tower", 1400, "rep", "cable", (c) => {
    stand(c, 0.1); c.p.lean = 0.14;
    shoulders(c);
    curl(c, 0, mix(1.45, 0.12, c.t), 0.12);
    curl(c, 1, mix(1.45, 0.12, c.t), 0.12);
    HL.x = 0.04; HR.x = -0.04;
  }],
  ["face-pull", "Face pull", "tower", 1500, "rep", "cable", (c) => {
    stand(c, 0.1); c.p.lean = -0.06;
    const m = shoulderMid(c);
    hands(c, mix(0.05, 0.19, c.t), m.y + mix(0, 0.09, c.t), m.z + mix(0.33, 0.13, c.t));
  }],
  ["cable-curl", "Cable curl", "tower", 1400, "rep", "cable", (c) => {
    stand(c);
    shoulders(c);
    curl(c, 0, mix(0.15, 2.1, c.t));
    curl(c, 1, mix(0.15, 2.1, c.t));
  }],
  ["crossover", "Cable crossover", "tower", 1600, "rep", "cable", (c) => {
    stand(c, 0.15); c.p.lean = 0.22;
    shoulders(c);
    const a = mix(1.15, 0.2, c.t);
    for (const i of [0, 1] as const) {
      const s = i ? shR : sh, out = i ? HR : HL;
      out.set(s.x + (i ? -1 : 1) * Math.sin(a) * 0.35, s.y - mix(0.03, 0.12, c.t), s.z + Math.cos(a) * 0.33);
      c.hand[i] = out;
    }
  }, [0, 0.42], PI],
  // Pull-up and dip tower.
  ["pull-up", "Pull-ups", "pulldip", 1700, "rep", "none", (c) => {
    c.p.bob = mix(0.38, 0.68, c.t);
    c.p.lean = 0.04; c.p.chestPitch = -0.12 * c.t; c.p.headPitch = -0.22 * c.t;
    hands(c, 0.2, 1.6, 0.03);
    c.p.hipL = c.p.hipR = 0.25 + 0.15 * c.t; c.p.kneeL = c.p.kneeR = 0.6 + 0.2 * c.t; c.p.ankleL = c.p.ankleR = 0.35;
  }],
  ["chin-up", "Chin-ups", "pulldip", 1700, "rep", "none", (c) => {
    c.p.bob = mix(0.37, 0.76, c.t);
    c.p.lean = 0.02; c.p.headPitch = -0.15 * c.t;
    hands(c, 0.13, 1.6, 0.04);
    c.p.hipL = c.p.hipR = 0.3; c.p.kneeL = c.p.kneeR = 0.7; c.p.ankleL = c.p.ankleR = 0.35;
  }],
  ["dip", "Dips", "pulldip", 1500, "rep", "none", (c) => {
    c.p.bob = mix(0.48, 0.24, c.t);
    c.p.lean = 0.08 + 0.22 * c.t;
    hands(c, 0.19, 0.945, 0);
    c.p.hipL = c.p.hipR = 0.3; c.p.kneeL = c.p.kneeR = 1.25; c.p.ankleL = c.p.ankleR = 0.3;
  }, [0, 0.33]],
  ["hanging-leg-raise", "Hanging leg raise", "pulldip", 1800, "rep", "none", (c) => {
    c.p.bob = 0.38;
    c.p.lean = -0.12 * c.t;
    hands(c, 0.2, 1.6, 0.03);
    c.p.hipL = c.p.hipR = mix(0.12, 1.55, c.t); c.p.kneeL = c.p.kneeR = mix(0.2, 0.08, c.t); c.p.ankleL = c.p.ankleR = 0.3;
  }],
  // Dumbbell rack.
  ["curl", "Bicep curls", "dumbbells", 1400, "rep", "db", (c) => {
    stand(c); shoulders(c);
    curl(c, 0, mix(0.1, 2.15, c.t)); curl(c, 1, mix(0.1, 2.15, c.t));
  }],
  ["hammer-curl", "Hammer curls", "dumbbells", 1300, "rep", "db", (c) => {
    stand(c); shoulders(c); c.axis = "z";
    curl(c, 0, c.odd ? mix(0.1, 2.1, c.t) : 0.1); curl(c, 1, c.odd ? 0.1 : mix(0.1, 2.1, c.t));
  }],
  ["lateral-raise", "Lateral raises", "dumbbells", 1500, "rep", "db", (c) => {
    // Raised in the shoulder blade's plane, a little forward of straight out.
    stand(c); shoulders(c); c.axis = "z";
    const a = mix(0.16, 1.4, c.t);
    swing(c, 0, a, 0.36, 0.83); swing(c, 1, a, 0.36, 0.83);
  }],
  ["front-raise", "Front raises", "dumbbells", 1500, "rep", "db", (c) => {
    stand(c); shoulders(c);
    const a = mix(0.12, 1.45, c.t);
    swing(c, 0, a, 0.355, 0.12); swing(c, 1, a, 0.355, 0.12);
  }],
  ["overhead-ext", "Overhead tricep extension", "dumbbells", 1500, "rep", "db1", (c) => {
    stand(c);
    const m = shoulderMid(c), a = mix(0.12, 1.9, c.t);
    hands(c, 0.06, m.y + 0.17 + 0.16 * Math.cos(a), m.z - 0.01 - 0.16 * Math.sin(a));
  }],
  ["db-press", "Dumbbell shoulder press", "dumbbells", 1500, "rep", "db", (c) => {
    stand(c); c.axis = "x";
    const m = shoulderMid(c);
    hands(c, mix(0.3, 0.15, c.t), m.y + mix(0.18, 0.34, c.t), m.z + 0.03);
  }],
  ["shrug", "Shrugs", "dumbbells", 1200, "rep", "db", (c) => {
    hips(c.p, FLOOR + 0.515 + 0.025 * c.t); feet(c); c.axis = "z";
    c.p.headPitch = 0.08 * c.t; c.p.chestPitch = -0.05 * c.t;
    shoulders(c);
    hands(c, sh.x + 0.03, sh.y - 0.345 + 0.04 * c.t, sh.z + 0.02, shR.x - 0.03, shR.y - 0.345 + 0.04 * c.t, shR.z + 0.02);
  }],
  ["bent-row", "Bent-over row", "dumbbells", 1500, "rep", "db", (c) => {
    hinge(c, 1, 0.95, 0.25); c.axis = "z";
    shoulders(c);
    for (const i of [0, 1] as const) {
      const s = i ? shR : sh, out = i ? HR : HL;
      out.set(s.x + (i ? -0.02 : 0.02), mix(s.y - 0.34, s.y - 0.12, c.t), mix(s.z + 0.02, s.z - 0.17, c.t));
      c.hand[i] = out;
    }
  }],
  // Power rack.
  ["squat", "Squats", "rack", 1900, "rep", "bar", (c) => {
    // A wide grip: the bar on the upper back, the arms out along it.
    squat(c, c.t, 0.62, 0.12);
    onChest(c, 0, 0.37, -0.14, w);
    hands(c, 0.48, w.y, w.z);
  }],
  ["front-squat", "Front squats", "rack", 1900, "rep", "bar", (c) => {
    squat(c, c.t, 0.25, 0.07);
    onChest(c, 0, 0.33, 0.2, w);
    hands(c, 0.16, w.y + 0.01, w.z);
  }],
  ["ohp", "Overhead press", "rack", 1600, "rep", "bar", (c) => {
    stand(c); c.p.headPitch = -0.15 * Math.sin(c.t * PI);
    const m = shoulderMid(c);
    hands(c, mix(0.15, 0.17, c.t), m.y + mix(0.04, 0.34, c.t), m.z + mix(0.1, 0.01, c.t));
  }],
  ["good-morning", "Good mornings", "rack", 1800, "rep", "bar", (c) => {
    hinge(c, c.t, 1.15, 0.2);
    onChest(c, 0, 0.37, -0.14, w);
    hands(c, 0.48, w.y, w.z);
  }],
  // Deadlift platform: the bar rests on the floor.
  ["deadlift", "Deadlift", "platform", 2000, "rep", "bar", (c) => {
    const d = 1 - c.t;
    hips(c.p, mix(FLOOR + 0.515, FLOOR + 0.33, d));
    c.p.lean = 0.92 * d; c.root.z = -0.1 * d; c.p.headPitch = -0.45 * d;
    feet(c);
    hang(c, 0.22, mix(0.05, 0.12, d));
  }],
  ["rdl", "Romanian deadlift", "platform", 1900, "rep", "bar", (c) => {
    hinge(c, c.t, 1.18, 0.14);
    hang(c, 0.22, mix(0.07, 0.11, c.t));
  }],
  ["barbell-row", "Barbell row", "platform", 1500, "rep", "bar", (c) => {
    hinge(c, 1, 0.95, 0.25);
    const m = shoulderMid(c);
    hands(c, 0.22, mix(m.y - 0.34, m.y - 0.13, c.t), mix(m.z + 0.04, m.z - 0.1, c.t));
  }],
  ["clean-press", "Clean and press", "platform", 3200, "rep", "bar", (c) => {
    // Floor, rack on the shoulders, overhead, back to the rack, the floor.
    const ph = c.ph;
    keys(c, [[0, FLOOR + 0.33, 0.92, -0.1], [0.2, FLOOR + 0.48, 0.25, -0.03], [0.3, FLOOR + 0.43, 0.05, 0], [0.38, FLOOR + 0.52, 0, 0], [0.62, FLOOR + 0.52, 0, 0], [0.75, FLOOR + 0.5, 0.1, 0], [0.85, FLOOR + 0.47, 0.45, -0.05], [1, FLOOR + 0.33, 0.92, -0.1]], ph);
    c.p.headPitch = -0.4 * c.p.lean;
    feet(c);
    const m = shoulderMid(c);
    const up = win(ph, 0.4, 0.5) - win(ph, 0.52, 0.62);
    if (ph > 0.26 && ph < 0.78) hands(c, mix(0.15, 0.17, up), m.y + mix(0.04, 0.34, up), m.z + mix(0.1, 0.01, up));
    else hang(c, 0.22, mix(0.05, 0.12, c.p.lean));
  }],
  // Hip-thrust bench: shoulders on its edge, feet flat.
  ["hip-thrust", "Hip thrust", "hipthrust", 1700, "rep", "bar", (c) => {
    const sy = 0.5, sz = -0.3, hy = mix(0.31, 0.5, c.t);
    const hz = sz + Math.sqrt(Math.max(0, 0.3 ** 2 - (sy - hy) ** 2));
    c.root.z = hz; hips(c.p, hy);
    c.p.lean = Math.atan2(sz - hz, sy - hy); c.p.headPitch = 0.35;
    feet(c, FLOOR, 0.33);
    onPelvis(c, 0, 0.0, 0.17, w);
    hands(c, 0.24, w.y + 0.02, w.z);
  }],
  ["glute-bridge", "Glute bridge", "hipthrust", 1500, "rep", "none", (c) => {
    const sy = FLOOR + 0.07, sz = -0.3, hy = mix(FLOOR + 0.075, FLOOR + 0.23, c.t);
    const hz = sz + Math.sqrt(Math.max(0, 0.3 ** 2 - (sy - hy) ** 2));
    c.root.z = hz; hips(c.p, hy);
    c.p.lean = Math.atan2(sz - hz, sy - hy); c.p.headPitch = 0.2;
    feet(c, FLOOR, 0.3);
    shoulders(c);
    hands(c, 0.17, FLOOR + 0.03, hz - 0.12);
  }, [0, 0.62]],
  // Leg machines.
  ["leg-press", "Leg press", "legpress", 1700, "rep", "none", (c) => {
    c.p.lean = -1.05; hips(c.p, 0.43);
    const r = mix(0.44, 0.27, c.t);
    feet(c, 0.4 + r * 0.64 - ON, r * 0.77, 0.4 + r * 0.64 - ON, r * 0.77, -2.3, -2.3);
    shoulders(c);
    hands(c, 0.24, 0.42, -0.05);
  }],
  ["calf-press", "Calf press", "legpress", 1100, "rep", "none", (c) => {
    c.p.lean = -1.05; hips(c.p, 0.43);
    const r = 0.44 + 0.03 * c.t, a = -2.3 + 0.45 * c.t;
    feet(c, 0.4 + r * 0.64 - ON, r * 0.77, 0.4 + r * 0.64 - ON, r * 0.77, a, a);
    hands(c, 0.24, 0.42, -0.05);
  }],
  ["leg-ext", "Leg extension", "legext", 1500, "rep", "none", (c) => {
    c.p.lean = -0.08; hips(c.p, 0.57);
    c.p.hipL = c.p.hipR = PI / 2 + 0.08;
    c.p.kneeL = c.p.kneeR = mix(1.5, 0.12, c.t);
    c.p.ankleL = c.p.ankleR = -0.25;
    hands(c, 0.23, 0.53, 0);
  }],
  ["leg-curl", "Leg curl", "legcurl", 1500, "rep", "none", (c) => {
    c.p.lean = PI / 2; hips(c.p, 0.6); c.p.headPitch = -0.55;
    c.p.hipL = c.p.hipR = -0.05;
    c.p.kneeL = c.p.kneeR = mix(0.05, 1.75, c.t);
    c.p.ankleL = c.p.ankleR = -0.6;
    hands(c, 0.17, 0.5, 0.62);
  }],
  ["calf-raise", "Standing calf raises", "calf", 1100, "rep", "none", (c) => {
    c.p.bob = mix(0.08, 0.2, c.t);
    c.p.ankleL = c.p.ankleR = mix(0.28, -0.5, c.t);
    c.hand[1] = HR.set(-0.06, 0.95, 0.29);
    c.p.armL = 0.05; c.p.elbowL = 0.15;
  }],
  // Turf.
  ["kb-swing", "Kettlebell swings", "kettlebells", 1500, "rep", "kb", (c) => {
    const d = 1 - c.t;
    hinge(c, d, 0.95, 0.35);
    shoulders(c);
    const a = mix(1.45, -0.32, d);
    swing(c, 0, a, 0.355, 0); swing(c, 1, a, 0.355, 0);
    HL.x -= 0.1; HR.x += 0.1;
  }],
  ["goblet-squat", "Goblet squats", "kettlebells", 1800, "rep", "kb", (c) => {
    squat(c, c.t, 0.22, 0.07);
    onChest(c, 0, 0.12, 0.3, w);
    hands(c, 0.05, w.y, w.z);
  }],
  ["battle-ropes", "Battle ropes", "ropes", 600, "stroke", "none", (c) => {
    hips(c.p, FLOOR + 0.42); c.p.lean = 0.35; c.root.z = -0.05; c.p.headPitch = -0.3;
    feet(c, FLOOR, 0.05);
    const wave = Math.sin(c.ph * 2 * PI) * 0.1;
    hands(c, 0.12, 0.68 + wave, 0.25, -0.12, 0.68 - wave, 0.25);
  }],
  ["box-jump", "Box jumps", "plyo", 2200, "rep", "none", (c) => {
    const ph = c.ph, top = 0.27;
    const up = win(ph, 0.22, 0.5), down = win(ph, 0.78, 0.98);
    const ground = mix(FLOOR, FLOOR + top, up - down);
    const dip = Math.sin(clamp01(ph / 0.25) * PI) * 0.12 + Math.sin(clamp01((ph - 0.48) / 0.2) * PI) * 0.1;
    const fly = Math.sin(clamp01((ph - 0.24) / 0.26) * PI) * 0.14;
    hips(c.p, ground + 0.52 - dip + fly);
    c.p.lean = dip * 2.5;
    c.root.z = 0.48 * (up - down);
    feet(c, ground, c.root.z, ground, c.root.z, fly * 4);
    shoulders(c);
    const arm = -0.6 * Math.sin(clamp01(ph / 0.25) * PI) + 1.6 * fly / 0.14;
    swing(c, 0, arm, 0.33, 0); swing(c, 1, arm, 0.33, 0);
  }],
  ["step-up", "Step-ups", "plyo", 1700, "rep", "none", (c) => {
    const top = 0.27, lead = c.odd ? 0 : 1;
    const place = win(c.t, 0, 0.25), u = win(c.t, 0.2, 0.85), trail = win(c.t, 0.4, 0.95);
    hips(c.p, FLOOR + 0.5 + top * u);
    c.p.lean = 0.2 * Math.sin(u * PI);
    c.root.z = mix(0.04, 0.46, u);
    const leadY = FLOOR + top * place + 0.05 * Math.sin(place * PI), leadZ = mix(0.02, 0.46, place);
    // The trailing heel lifts first, then the foot follows onto the box.
    const heel = 0.12 * win(c.t, 0.15, 0.4) * (1 - trail);
    const trailY = FLOOR + heel + top * trail + 0.06 * Math.sin(trail * PI), trailZ = mix(0.02, 0.46, trail);
    if (lead === 0) feet(c, leadY, leadZ, trailY, trailZ, 0, heel * 6);
    else feet(c, trailY, trailZ, leadY, leadZ, heel * 6, 0);
    c.p.armL = 0.4 * (lead ? 1 : -1) * Math.sin(u * PI); c.p.armR = -c.p.armL;
  }],
  ["lunge", "Lunges", "turf", 1700, "rep", "none", (c) => {
    const out = win(c.t, 0, 0.45), down = win(c.t, 0.35, 1);
    hips(c.p, FLOOR + 0.52 - 0.22 * down);
    c.root.z = 0.15 * out;
    c.p.lean = 0.06 * down;
    const lead = c.odd ? 0 : 1;
    const z = 0.32 * out;
    if (lead === 0) feet(c, FLOOR, z, FLOOR, -0.02 * down, 0, 0.9 * down);
    else feet(c, FLOOR, -0.02 * down, FLOOR, z, 0.9 * down, 0);
    c.p.armL = c.p.armR = 0.1; c.p.elbowL = c.p.elbowR = 0.4;
  }],
  ["burpee", "Burpees", "turf", 2600, "rep", "none", (c) => {
    // Stand, squat with hands down, jump the feet back to a plank, jump
    // them in, jump up with the arms overhead.
    const ph = c.ph;
    const down = win(ph, 0, 0.16) - win(ph, 0.7, 0.82), back = win(ph, 0.2, 0.32) - win(ph, 0.55, 0.67), fly = Math.sin(clamp01((ph - 0.78) / 0.16) * PI);
    const hop = Math.sin(clamp01((ph - 0.2) / 0.12) * PI) * 0.06 + Math.sin(clamp01((ph - 0.55) / 0.12) * PI) * 0.06;
    // The squat (hands on the floor) and the plank, blended.
    const hy = mix(mix(FLOOR + 0.52, FLOOR + 0.18, down), FLOOR + 0.07 + 0.47 * Math.sin(0.4), back) + 0.12 * fly;
    hips(c.p, hy);
    c.p.lean = mix(1.0 * down, PI / 2 - 0.4, back);
    c.root.z = mix(-0.05 * down, -0.07, back);
    const fz = mix(0, -0.5, back), fy = mix(FLOOR + 0.12 * fly, FLOOR + 0.07 - ON, back) + hop, toe = mix(fly * 0.5, 0.85, back);
    feet(c, fy, fz, fy, fz, toe, toe);
    c.p.headPitch = -0.4 * c.p.lean;
    shoulders(c);
    if (down > 0.85 || back > 0) hands(c, 0.17, FLOOR + 0.02, 0.2);
    else { const a = mix(0.1, 2.9, Math.max(fly, win(ph, 0.78, 0.86) * (1 - win(ph, 0.94, 1)))); swing(c, 0, a, 0.34, 0.05); swing(c, 1, a, 0.34, 0.05); }
  }],
  ["jump-rope", "Jump rope", "turf", 520, "skip", "none", (c) => {
    const hop = Math.sin(c.ph * PI) * 0.05;
    hips(c.p, FLOOR + 0.51 + hop);
    feet(c, FLOOR + hop, 0.01, FLOOR + hop, 0.01, hop * 6);
    shoulders(c);
    const a = c.ph * 2 * PI;
    hands(c, 0.19 + 0.02 * Math.cos(a), 0.66 + 0.03 * Math.sin(a) + hop, 0.06 + 0.03 * Math.cos(a));
  }],
  ["jab-cross", "Jab-cross", "bag", 700, "rep", "none", (c) => {
    hips(c.p, FLOOR + 0.46); c.p.lean = 0.12;
    feet(c, FLOOR, 0.11, FLOOR, -0.12, 0, 0.3);
    const jab = c.odd, side = jab ? 0 : 1;
    c.p.chestYaw = (jab ? -0.25 : 0.5) * c.t;
    const m = shoulderMid(c);
    hands(c, 0.1, m.y + 0.07, m.z + 0.16, -0.1, m.y + 0.07, m.z + 0.14);
    const h = side ? HR : HL;
    h.set(mix(h.x, 0, c.t), mix(h.y, 0.98, c.t), mix(h.z, 0.37, c.t));
  }],
  // Cardio: a press keeps the machine going.
  ["run", "Run", "treadmill", 700, "stride", "none", (c) => {
    stepGait(gait, c.dt, 0, c.t > 0 ? 7 : 0, 0, gaitOptions);
    const g = gait.pose;
    for (const k of ["bob", "lean", "hipRoll", "hipYaw", "chestYaw", "chestPitch", "hipL", "hipR", "kneeL", "kneeR", "ankleL", "ankleR", "armL", "armR", "elbowL", "elbowR", "spreadL", "spreadR"] as const) c.p[k] = g[k];
    c.p.bob += units(0.27);
  }],
  ["cycle", "Cycle", "bike", 900, "stroke", "none", (c) => {
    c.p.lean = 0.42; hips(c.p, 0.67); c.root.z = -0.12;
    const a = c.ph * 2 * PI;
    for (const i of [0, 1] as const) {
      const b = a + i * PI, f = i ? FR : FL;
      c.foot[i] = f.set(i ? -FOOT_X : FOOT_X, 0.36 + 0.1 * Math.sin(b), 0.12 + 0.1 * Math.cos(b));
      c.toe[i] = 0.2 + 0.25 * Math.sin(b);
    }
    hands(c, 0.16, 0.93, 0.33);
  }],
  ["row", "Row", "erg", 1800, "stroke", "none", (c) => {
    const ph = c.ph;
    const drive = win(ph, 0, 0.35), back = 1 - win(ph, 0.4, 1);
    const u = ph < 0.38 ? drive : back;
    c.root.z = mix(0.21, 0.04, u);
    hips(c.p, 0.39);
    c.p.lean = mix(0.4, -0.28, u);
    feet(c, 0.27, 0.48, 0.27, 0.48, -0.6, -0.6);
    const arms = ph < 0.38 ? win(ph, 0.2, 0.36) : 1 - win(ph, 0.4, 0.55);
    const m = shoulderMid(c);
    hands(c, 0.08, m.y + mix(-0.12, -0.17, arms), m.z + mix(0.33, 0.1, arms));
  }],
  ["climb", "Climb", "climber", 900, "stride", "none", (c) => {
    const a = c.ph * 2 * PI;
    const l = 0.1 + 0.1 * Math.sin(a), r = 0.1 - 0.1 * Math.sin(a);
    hips(c.p, FLOOR + 0.49 + 0.3 * Math.min(l, r));
    c.p.lean = 0.15;
    feet(c, FLOOR + 0.06 + l, 0.14 - l * 0.4, FLOOR + 0.06 + r, 0.14 - r * 0.4);
    hands(c, 0.22, 0.92, 0.2);
  }],
  // Mats.
  ["push-up", "Push-ups", "mata", 1400, "rep", "none", (c) => {
    plankLine(c, mix(0.4, 0.13, c.t));
    palms(c, FLOOR + 0.02, 0.03, 0.2);
    c.p.headPitch = -0.4;
  }],
  ["plank", "Plank", "mata", 2600, "breath", "none", (c) => {
    plankLine(c, 0.4 - 0.02 * c.t);
    palms(c, FLOOR + 0.02, 0.02);
    c.p.headPitch = -0.45;
  }],
  ["mountain-climber", "Mountain climbers", "mata", 700, "rep", "none", (c) => {
    plankLine(c, 0.4);
    palms(c, FLOOR + 0.02, 0.02);
    const i = c.odd ? 0 : 1, f = i ? FR : FL;
    f.set(f.x, FLOOR + 0.07 + 0.06 * c.t, mix(-0.55, -0.2, c.t));
    c.toe[i] = mix(0.7, 0.2, c.t);
    c.p.headPitch = -0.45;
  }],
  ["crunch", "Crunches", "matb", 1300, "rep", "none", (c) => {
    supine(c, FLOOR); c.p.lean += 0.55 * c.t; c.p.headPitch = 0.3 + 0.2 * c.t;
    feet(c, FLOOR, 0.3);
    c.p.armL = c.p.armR = 0.6 + 0.4 * c.t; c.p.elbowL = c.p.elbowR = 0.3;
  }],
  ["russian-twist", "Russian twists", "matb", 1000, "rep", "ball", (c) => {
    c.p.lean = -0.62; hips(c.p, FLOOR + 0.1); c.p.headPitch = 0.2;
    feet(c, FLOOR + 0.07, 0.3);
    c.p.chestYaw = (c.odd ? 0.55 : -0.55) * c.t;
    onChest(c, 0, 0.12, 0.3, w);
    hands(c, 0.06, w.y, w.z, -0.06);
    HL.x += w.x; HR.x += w.x;
  }],
  ["leg-raise", "Leg raises", "matb", 1600, "rep", "none", (c) => {
    supine(c, FLOOR);
    c.p.hipL = c.p.hipR = mix(0.05, 1.5, c.t); c.p.kneeL = c.p.kneeR = 0.08;
    c.p.ankleL = c.p.ankleR = 0.4;
    c.p.armL = c.p.armR = 0.1; c.p.spreadL = c.p.spreadR = 0.2;
  }],
  ["superman", "Superman", "matb", 1700, "rep", "none", (c) => {
    c.p.lean = PI / 2; hips(c.p, FLOOR + 0.085);
    c.p.chestPitch = -0.3 * c.t; c.p.headPitch = -0.4 - 0.25 * c.t;
    c.p.hipL = c.p.hipR = -0.32 * c.t; c.p.ankleL = c.p.ankleR = 0.6;
    c.p.armL = c.p.armR = PI - 0.15 - 0.35 * c.t; c.p.elbowL = c.p.elbowR = 0.1;
  }],
  ["toe-touch", "Toe-touch stretch", "stretch", 2600, "breath", "none", (c) => {
    hinge(c, 1, 1.4 + 0.08 * c.t, 0.4);
    c.p.headPitch = -0.2;
    shoulders(c);
    hands(c, sh.x - 0.04, sh.y - 0.35, sh.z + 0.03, shR.x + 0.04, shR.y - 0.35, shR.z + 0.03);
  }],
  ["wall-sit", "Wall sit", "stretch", 2600, "breath", "none", (c) => {
    hips(c.p, FLOOR + 0.29 - 0.01 * c.t); c.root.z = -0.29; c.p.lean = -0.02;
    feet(c, FLOOR, -0.06);
    c.p.armL = c.p.armR = 0.15; c.p.elbowL = c.p.elbowR = 0.2;
  }, [0.95, 0]],
];

export const EXERCISES: Exercise[] = LIST.map(([id, name, station, repMs, unit, hold, pose, at, turn]) => ({
  id,
  name,
  station,
  repMs,
  unit,
  hold,
  pose,
  at,
  turn,
}));
export const exercisesAt = (station: string) => EXERCISES.filter((e) => e.station === station);
export const exerciseById = (id: string) => EXERCISES.find((e) => e.id === id);

/** One frame's goal pose for exercise `e` (IK solved), into `c`. */
export function solveExercise(e: Exercise, c: Ctx) {
  neutral(c.p);
  c.root.set(0, 0, 0);
  c.hand[0] = c.hand[1] = c.foot[0] = c.foot[1] = null;
  c.toe[0] = c.toe[1] = 0;
  c.axis = "x";
  e.pose(c);
  solveBody(c.p, c.root.x, c.root.z);
  for (const i of [0, 1] as const) {
    const side = i ? -1 : 1;
    const f = c.foot[i];
    if (f) reachLeg(c.p, side, toWorldInPlace(f, w), c.toe[i]);
  }
  for (const i of [0, 1] as const) {
    const h = c.hand[i];
    if (h) reachArm(c.p, i ? -1 : 1, toWorldInPlace(h, w));
  }
}
/** Exercise frame → world, into `out`. */
function toWorldInPlace(v: THREE.Vector3, out: THREE.Vector3) {
  const co = Math.cos(frame.heading),
    si = Math.sin(frame.heading);
  return out.set(frame.x + v.x * co + v.z * si, v.y, frame.z - v.x * si + v.z * co);
}
