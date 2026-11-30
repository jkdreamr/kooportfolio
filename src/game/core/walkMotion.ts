/**
 * The walker's weight (pure, shared by the hub and the rooms): speed through
 * a velocity, and the drawn facing turning the short way round.
 */
/** u/s² toward a faster target, and when slowing, stopping or reversing. */
export const WALK_ACCEL = 40;
export const WALK_BRAKE = 45;
/** Move `v` (x, z) toward the target velocity; returns `v`. */
export function stepVelocity(v: { vx: number; vz: number }, tx: number, tz: number, dt: number) {
  const ex = tx - v.vx,
    ez = tz - v.vz,
    gap = Math.hypot(ex, ez),
    gain = (tx * v.vx + tz * v.vz < v.vx * v.vx + v.vz * v.vz ? WALK_BRAKE : WALK_ACCEL) * dt;
  if (gap <= gain) {
    v.vx = tx;
    v.vz = tz;
  } else {
    v.vx += (ex / gap) * gain;
    v.vz += (ez / gap) * gain;
  }
  return v;
}
/** The drawn yaw one frame on toward `heading`: the short way (no spins
 * across ±π), rate 14, at most 16 rad/s. */
export function turnToward(yaw: number, heading: number, dt: number) {
  const turn = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
  return yaw + Math.max(-16 * dt, Math.min(16 * dt, turn * (1 - Math.exp(-14 * dt))));
}
