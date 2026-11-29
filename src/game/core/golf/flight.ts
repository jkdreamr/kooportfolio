/**
 * Air phase (PLAN_GOLF §4.4): gravity, drag and Magnus lift on a spinning
 * ball through wind that grows with height. Pure and allocation-free: the
 * caller owns the state object.
 */
export const G = 9.81;
export const BALL_MASS = 0.0459;
export const BALL_RADIUS = 0.02135;
const AIR = 1.2;
/** ½ρA/m. */
const K = (0.5 * AIR * Math.PI * BALL_RADIUS * BALL_RADIUS) / BALL_MASS;
/** Spin decay time constant, s. */
export const SPIN_DECAY = 24;
export const RPM = (2 * Math.PI) / 60;

export type AirState = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Spin rate, rad/s, about the unit axis (ax, ay, az). */
  w: number;
  ax: number;
  ay: number;
  az: number;
};

/** Wind at a height above the ground, as a factor of the course wind the
 * HUD shows: a power-law profile, sheltered near the ground and capped
 * aloft (calibrated against tests/golf/flight.test.ts). */
export function windFactor(h: number) {
  const f = 0.78 * Math.pow(Math.max(h, 0.01) / 10, 0.2);
  return f < 0.3 ? 0.3 : f > 0.95 ? 0.95 : f;
}

const acc = { x: 0, y: 0, z: 0 };
/** Acceleration on the ball (into `acc`). `wx, wz` is the wind at its height. */
function accel(s: AirState, vx: number, vy: number, vz: number, wx: number, wz: number) {
  const rx = vx - wx,
    ry = vy,
    rz = vz - wz;
  const v = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1e-6;
  const wa = Math.abs(s.w);
  const S = (BALL_RADIUS * wa) / v;
  const cd = 0.22 + 0.19 * S;
  // Topspin (negative w) lifts downward.
  const cl = wa < 1e-3 ? 0 : Math.min(0.3, 0.05 + 1.6 * S) * (s.w < 0 ? -1 : 1);
  // Lift along axis × v_rel.
  let lx = s.ay * rz - s.az * ry,
    ly = s.az * rx - s.ax * rz,
    lz = s.ax * ry - s.ay * rx;
  const ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
  lx /= ll;
  ly /= ll;
  lz /= ll;
  const q = K * v * v;
  acc.x = (-cd * rx) / v * q + cl * lx * q;
  acc.y = (-cd * ry) / v * q + cl * ly * q - G;
  acc.z = (-cd * rz) / v * q + cl * lz * q;
}

/** One midpoint (RK2) step of `dt` seconds. `wx, wz`: wind at the ball. */
export function stepAir(s: AirState, dt: number, wx: number, wz: number) {
  accel(s, s.vx, s.vy, s.vz, wx, wz);
  const mx = s.vx + acc.x * dt * 0.5,
    my = s.vy + acc.y * dt * 0.5,
    mz = s.vz + acc.z * dt * 0.5;
  accel(s, mx, my, mz, wx, wz);
  s.x += mx * dt;
  s.y += my * dt;
  s.z += mz * dt;
  s.vx += acc.x * dt;
  s.vy += acc.y * dt;
  s.vz += acc.z * dt;
  s.w *= Math.exp(-dt / SPIN_DECAY);
}

/** Sets up the air state from a launch (bearing 0 = −Z, + toward +X). */
export function launchState(
  s: AirState,
  x: number,
  y: number,
  z: number,
  speed: number,
  angle: number,
  dir: number,
  spinRpm: number,
  tilt: number,
) {
  const dx = Math.sin(dir),
    dz = -Math.cos(dir);
  const h = Math.cos(angle) * speed;
  s.x = x;
  s.y = y;
  s.z = z;
  s.vx = dx * h;
  s.vy = Math.sin(angle) * speed;
  s.vz = dz * h;
  s.w = spinRpm * RPM;
  // Backspin axis = the golfer's right (dir × up), tilted about the line of
  // flight: + tilt leans it so lift pushes right (a fade).
  const rx = -dz,
    rz = dx;
  const c = Math.cos(tilt),
    sn = Math.sin(tilt);
  s.ax = rx * c;
  s.ay = -sn;
  s.az = rz * c;
}
