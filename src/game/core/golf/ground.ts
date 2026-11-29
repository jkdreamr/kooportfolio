/**
 * Ground phase (PLAN_GOLF §4.4): what each surface does to a landing ball
 * (restitution, friction, turf give) and to a rolling one (deceleration,
 * static hold), plus cup capture. Pure.
 */
import { BALL_RADIUS, G } from "./flight";
import type { CourseTuning, Surface } from "./types";

export type SurfaceFeel = {
  /** Restitution at low impact speed. */
  e: number;
  /** Sliding friction during an impact. */
  mu: number;
  /** Rolling deceleration, m/s². */
  roll: number;
  /** Turf give: Penner crater coefficient, degrees. */
  crater: number;
};

/** Green rolling deceleration from the stimp reading (feet). */
export const stimpDecel = (stimp: number) => (1.83 * 1.83) / (2 * 0.3048 * stimp);

const cache = new WeakMap<CourseTuning, Record<Surface, SurfaceFeel>>();
export function surfaceFeel(t: CourseTuning): Record<Surface, SurfaceFeel> {
  const hit = cache.get(t);
  if (hit) return hit;
  const green = stimpDecel(t.greenStimp);
  const fw = t.fairwayMu * G;
  const feel: Record<Surface, SurfaceFeel> = {
    cup: { e: t.greenE, mu: 0.4, roll: green, crater: t.greenCrater },
    green: { e: t.greenE, mu: 0.4, roll: green, crater: t.greenCrater },
    fringe: { e: t.greenE * 0.95, mu: 0.45, roll: green * 1.6, crater: t.greenCrater * 1.05 },
    tee: { e: t.fairwayE, mu: 0.45, roll: fw, crater: t.fairwayCrater },
    fairway: { e: t.fairwayE, mu: 0.45, roll: fw, crater: t.fairwayCrater },
    firstCut: { e: t.fairwayE * 0.8, mu: 0.5, roll: 0.18 * G, crater: t.fairwayCrater * 1.15 },
    rough: { e: 0.25, mu: 0.6, roll: 0.35 * G, crater: t.fairwayCrater * 1.5 },
    deep: { e: 0.15, mu: 0.7, roll: 0.6 * G, crater: t.fairwayCrater * 2 },
    bunker: { e: 0.06, mu: 0.8, roll: 1.2 * G, crater: 40 },
    path: { e: 0.75, mu: 0.25, roll: 0.05 * G, crater: 0 },
    rock: { e: 0.6, mu: 0.3, roll: 0.2 * G, crater: 0 },
    penalty: { e: 0.2, mu: 0.6, roll: 0.4 * G, crater: 12 },
    water: { e: 0, mu: 1, roll: 10 * G, crater: 0 },
    ob: { e: 0.25, mu: 0.6, roll: 0.35 * G, crater: 12 },
  };
  cache.set(t, feel);
  return feel;
}

/** Restitution falls with impact speed (turf absorbs hard landings). */
export const restitution = (e0: number, vn: number) => e0 / (1 + Math.abs(vn) / 6);

export type Impact = {
  /** Velocity in and out (world). */
  vx: number;
  vy: number;
  vz: number;
  /** Backspin about the horizontal axis perpendicular to travel, rad/s
   * (positive = backspin). */
  w: number;
};

/**
 * One bounce off a surface with unit normal (nx, ny, nz). Penner's model:
 * the turf gives under the ball (a crater tilts the effective normal back
 * toward it, more for fast, steep landings), then a rigid-sphere impact with
 * friction: the ball either grips (rolls out of it, backspin can reverse
 * it) or slides.
 */
export function bounce(b: Impact, nx: number, ny: number, nz: number, f: SurfaceFeel, greenSoft = false) {
  const vn0 = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn0 >= 0) return;
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  // Tangent direction of travel along the surface.
  let tx = b.vx - vn0 * nx,
    ty = b.vy - vn0 * ny,
    tz = b.vz - vn0 * nz;
  const vt0 = Math.hypot(tx, ty, tz);
  if (vt0 > 1e-6) {
    tx /= vt0;
    ty /= vt0;
    tz /= vt0;
  } else {
    tx = 0;
    ty = 0;
    tz = 0;
  }
  const angle = Math.atan2(-vn0, vt0);
  // Crater: rotate the normal toward the incoming ball by θc.
  const thetaC = f.crater > 0 ? ((f.crater * Math.PI) / 180) * (speed / 18.6) * (angle / 0.775) : 0;
  const c = Math.cos(Math.min(thetaC, 0.6)),
    s = Math.sin(Math.min(thetaC, 0.6));
  // Effective normal n' = n·cos − t·sin (leans back toward the ball).
  const ex = nx * c - tx * s,
    ey = ny * c - ty * s,
    ez = nz * c - tz * s;
  // Effective tangent t' = t·cos + n·sin.
  const fx = tx * c + nx * s,
    fy = ty * c + ny * s,
    fz = tz * c + nz * s;
  const vn = b.vx * ex + b.vy * ey + b.vz * ez;
  const vt = b.vx * fx + b.vy * fy + b.vz * fz;
  if (vn >= 0) {
    // Grazing: the crater faces away; just keep going along the surface.
    return;
  }
  let e = restitution(f.e, vn);
  if (greenSoft) e *= 1 - 0.5 * Math.sin(angle);
  const vnOut = -e * vn;
  const r = BALL_RADIUS;
  const grip = (5 * vt - 2 * r * b.w) / 7;
  const slideLoss = f.mu * (1 + e) * Math.abs(vn);
  let vtOut: number;
  if (slideLoss >= vt - grip) {
    vtOut = grip;
    b.w = -vtOut / r; // rolling: topspin when moving forward
  } else {
    vtOut = vt - slideLoss;
    b.w -= (5 * slideLoss) / (2 * r);
  }
  b.vx = fx * vtOut + ex * vnOut;
  b.vy = fy * vtOut + ey * vnOut;
  b.vz = fz * vtOut + ez * vnOut;
}

/** Real cup radius scaled for playability (one constant). */
export const CUP_RADIUS = 0.054 * 1.35;
/** Capture speed at dead centre, m/s. */
export const CUP_CAPTURE = 1.63;
/** Whether a ball passing the cup at `speed`, its line `d` from the centre,
 * drops. */
export const cupCaptures = (speed: number, d: number) =>
  d < CUP_RADIUS && speed < CUP_CAPTURE * Math.sqrt(1 - (d / CUP_RADIUS) ** 2);
