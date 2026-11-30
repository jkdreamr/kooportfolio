/**
 * The vehicles' paths for a journey: the walk to the jet's stairs, the jet's
 * ground track and flight profile, the train on its rails. Only the lazy
 * journey chunk (and tests) need these, so they live apart from the engine's
 * journey constants in ./journey.
 */
import { railPose, railForWorld } from "./islandRail";
import type { TravelMode } from "./travel";
import type { WorldId } from "./worlds";
import { CatmullRomCurve3, Vector3 } from "three";
import { findPath, walkHeightAt } from "./world";
import { GROUND_Y } from "./walkSurfaces";
import { journeyDistance, journeyEase, journeyGate, JOURNEY_SHOT } from "./journey";

const boardingCurves = new Map<string, CatmullRomCurve3>();
// Around the tail and up the stairs beside the parked jet's nose, rather than
// through the fuselage. Offsets from the gate match the apron/stairs layout.
function boardingCurve(gate: readonly [number, number]) {
  const key = `${gate[0]},${gate[1]}`;
  let curve = boardingCurves.get(key);
  if (!curve) {
    curve = new CatmullRomCurve3([
      new Vector3(gate[0], 0.18, gate[1]),
      new Vector3(gate[0] - 2.9, 0.18, gate[1] + 0.6),
      new Vector3(gate[0] - 2.9, 0.18, gate[1] + 2.3),
      new Vector3(gate[0] - 0.75, 0.72, gate[1] + 2.3),
      new Vector3(gate[0], 0.72, gate[1] + 2.3),
    ]);
    boardingCurves.set(key, curve);
  }
  return curve;
}

/** Within this of the boarding path (m), boarding starts where the traveller
 * stands: no walk back to the gate first. */
export const BOARD_IN_PLACE = 3;
const PATH_SAMPLES = 64;
/** The boarding path's nearest point to `at`: its eased progress `u`, the
 * point and how far `at` is from it. The plane's path is the curve round
 * the tail and up the stairs; the train's, the gate to the parked coach's
 * door across the platform. */
export function boardingStart(mode: TravelMode, world: WorldId | undefined, at: readonly (number | undefined)[]) {
  let best = { u: 0, point: [0, 0] as [number, number], gap: Infinity };
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    const u = i / PATH_SAMPLES,
      { x, z } = boardingLine(mode, u, world),
      gap = Math.hypot(at[0]! - x, at[1]! - z);
    if (gap < best.gap) best = { u, point: [x, z], gap };
  }
  return best;
}
/** The boarding path at eased progress `u` (0 gate → 1 cabin). */
function boardingLine(mode: TravelMode, u: number, world?: WorldId) {
  if (mode === "plane") {
    const curve = boardingCurve(journeyGate(mode, world));
    const point = curve.getPointAt(u),
      tangent = curve.getTangentAt(u);
    return { x: point.x, y: point.y, z: point.z, heading: Math.atan2(tangent.x, tangent.z) };
  }
  const gate = journeyGate(mode, world),
    parked = journeyPose(mode, 0, world);
  return {
    x: gate[0] + (parked.x - gate[0]) * u,
    y: 0.18 + (parked.y - 0.18) * u,
    z: gate[1] + (parked.z - gate[1]) * u,
    heading: Math.atan2(parked.x - gate[0], parked.z - gate[1]),
  };
}

/**
 * How a traveller at `origin` gets aboard: `route`, the walk (A*) to the
 * boarding path's nearest point, and `from`, where boarding then starts.
 * Already within BOARD_IN_PLACE of the path (on the platform, at the stair
 * foot): no walk, board from where they stand. Otherwise walk to the path's
 * nearest reachable point (the gate if that is unreachable) and board on
 * from there. Neither ever walks back past the boarding point.
 */
export function boardingPlan(mode: TravelMode, world: WorldId, origin: readonly [number, number]) {
  const join = boardingStart(mode, world, origin);
  if (join.gap <= BOARD_IN_PLACE)
    return { route: [] as [number, number][], from: [origin[0], origin[1], GROUND_Y + walkHeightAt(origin[0], origin[1], world)] as const };
  for (const target of [join.point, [...journeyGate(mode, world)] as [number, number]]) {
    const path = findPath([origin[0], origin[1]], target, world);
    if (path.length) return { route: [...path, target], from: [target[0], target[1]] as const };
  }
  return { route: [] as [number, number][], from: undefined };
}

/** Walk round the tail and up the stairs, rather than through the fuselage.
 * `from` (where the traveller stands, within BOARD_IN_PLACE of the path):
 * board from there, joining the path at its nearest point and walking only
 * the rest of it, never back to the gate. */
export function boardingPose(
  mode: TravelMode,
  progress: number,
  world?: WorldId,
  from?: readonly [number, number, number?],
) {
  const p = journeyEase(progress);
  const join = from ? boardingStart(mode, world, from) : null,
    u0 = join?.u ?? 0;
  const line = boardingLine(mode, u0 + (1 - u0) * p, world);
  let { x, y, z, heading } = line;
  if (from && join) {
    // The step from where they stand onto the path fades out as they go.
    const lead = boardingLine(mode, u0, world),
      w = 1 - p;
    x += (from[0] - lead.x) * w;
    z += (from[1] - lead.z) * w;
    if (from[2] !== undefined) y += (from[2] - lead.y) * w;
    if (mode === "train") {
      const end = boardingLine(mode, 1, world);
      heading = Math.atan2(end.x - from[0], end.z - from[1]);
    }
  }
  return {
    x,
    y: mode === "plane" ? Math.max(0.18, Math.min(0.72, y)) : y,
    z,
    heading,
    visible: p < 0.97,
  };
}

/* ------------------------------------------------ the jet's flight profile */

/** Track distance (0–1) where the jet lifts off and touches down. */
export const PLANE_LIFTOFF = 0.07;
export const PLANE_TOUCHDOWN = 0.945;
const DEG = Math.PI / 180;
const mix = (a: number, b: number, w: number) => a + (b - a) * w;
/** ds/dp of the ride's distance curve. */
export function journeySpeed(p: number) {
  const q = Math.min(p, 1 - p) / 0.18;
  return q >= 1 ? 1 / 0.82 : (3 * q * q - 2 * q * q * q) / 0.82;
}
/** Height above the apron at track distance `s`: smooth (C2) everywhere. */
export function planeAltitude(s: number) {
  if (s <= PLANE_LIFTOFF || s >= PLANE_TOUCHDOWN) return 0;
  if (s < 0.36) return 36 * journeyEase((s - PLANE_LIFTOFF) / (0.36 - PLANE_LIFTOFF));
  if (s <= 0.64) return 36;
  return 36 * (1 - journeyEase((s - 0.64) / (PLANE_TOUCHDOWN - 0.64)));
}
/* The jet's ground track, relative to its stand (the gate + 4 m on z), by
 * metres along it. The terminal stands behind the stand (−z), the apron
 * stairs on its right and the coast close by on its left, so the jet both
 * leaves and comes home over the open north: the take-off roll and climb
 * out (+z), a gentle right turn, a wide left turn back round to a straight-in
 * final heading south on a line just left of the stand, and a tight taxi
 * U-turn into it, nose out again. No part of the track, and no wing tip,
 * crosses the terminal. Straights and arcs (radius < 0: a right turn), so
 * the stand is met exactly; the bank follows a smoothed curvature. */
const TRACK = { climbOut: 30, veer: 25, veerAngle: Math.PI / 3, turn: 30, taxi: 2 } as const;
const VEER_SIN = Math.sin(TRACK.veerAngle),
  VEER_COS = Math.cos(TRACK.veerAngle);
/** Straight between the turns: the left turn ends on the final line. */
const TRACK_CROSS = (TRACK.turn * (1 + VEER_COS) - TRACK.veer * (1 - VEER_COS) - 2 * TRACK.taxi) / VEER_SIN;
const TRACK_FINAL = TRACK.climbOut + (TRACK.veer + TRACK.turn) * VEER_SIN + TRACK_CROSS * VEER_COS;
const TRACK_LEGS: readonly (readonly [length: number, radius: number])[] = [
  [TRACK.climbOut, 0],
  [TRACK.veerAngle * TRACK.veer, -TRACK.veer],
  [TRACK_CROSS, 0],
  [(Math.PI + TRACK.veerAngle) * TRACK.turn, TRACK.turn],
  [TRACK_FINAL, 0],
  [Math.PI * TRACK.taxi, TRACK.taxi],
];
/** Track length (m). */
export const PLANE_TRACK_LENGTH = TRACK_LEGS.reduce((sum, [length]) => sum + length, 0);
const trackAt = { x: 0, z: 0, heading: 0, curvature: 0 };
/** Offset from the stand, heading and curvature at `metres` along the track
 * (writes one shared object: no allocation per frame). */
function planeTrack(metres: number) {
  let left = Math.max(0, Math.min(PLANE_TRACK_LENGTH, metres));
  let x = 0,
    z = 0,
    heading = 0;
  for (const [length, radius] of TRACK_LEGS) {
    const d = Math.min(left, length);
    if (radius === 0) {
      x += Math.sin(heading) * d;
      z += Math.cos(heading) * d;
    } else {
      // Left turns (heading grows): the centre is at (cos h, −sin h)·r; a
      // negative radius puts it on the right and turns the other way.
      const cx = x + Math.cos(heading) * radius,
        cz = z - Math.sin(heading) * radius;
      heading += d / radius;
      x = cx - Math.cos(heading) * radius;
      z = cz + Math.sin(heading) * radius;
    }
    trackAt.curvature = radius ? 1 / radius : 0;
    left -= d;
    if (left <= 0) break;
  }
  trackAt.x = x;
  trackAt.z = z;
  trackAt.heading = heading;
  return trackAt;
}
/** Curvature averaged over ±18 m (the bank rolls in and out, never steps). */
const BANK_SAMPLES = 512;
const bankCurvature = (() => {
  const raw = new Float64Array(BANK_SAMPLES + 1);
  for (let i = 0; i <= BANK_SAMPLES; i++) raw[i] = planeTrack((i / BANK_SAMPLES) * PLANE_TRACK_LENGTH).curvature;
  const window = Math.round((18 / PLANE_TRACK_LENGTH) * BANK_SAMPLES);
  const out = new Float64Array(BANK_SAMPLES + 1);
  for (let i = 0; i <= BANK_SAMPLES; i++) {
    let sum = 0,
      weight = 0;
    for (let k = -window; k <= window; k++) {
      const j = i + k;
      if (j < 0 || j > BANK_SAMPLES) continue;
      const w = 1 - Math.abs(k) / (window + 1);
      sum += raw[j] * w;
      weight += w;
    }
    out[i] = sum / weight;
  }
  return out;
})();
function smoothedCurvature(s: number) {
  const f = Math.max(0, Math.min(1, s)) * BANK_SAMPLES,
    i = Math.min(BANK_SAMPLES - 1, Math.floor(f));
  return bankCurvature[i] + (bankCurvature[i + 1] - bankCurvature[i]) * (f - i);
}
/** Nose-up attitude (radians): rotate, climb, cruise, descend, flare,
 * derotate, and a small dip as the brakes bite. */
function planePitch(s: number) {
  const fpa =
    Math.atan((planeAltitude(s + 1e-4) - planeAltitude(s - 1e-4)) / 2e-4 / PLANE_TRACK_LENGTH) / DEG;
  let deg = 9 * journeyEase((s - 0.036) / 0.06);
  deg = mix(deg, 16 * Math.tanh((fpa + 4) / 16), journeyEase((s - 0.08) / 0.05));
  deg = mix(deg, 2, journeyEase((s - 0.26) / 0.13));
  deg = mix(deg, 2 + 0.12 * fpa, journeyEase((s - 0.63) / 0.05));
  deg = mix(deg, 6, journeyEase((s - 0.9) / (PLANE_TOUCHDOWN - 0.9)));
  deg = mix(deg, 0, journeyEase((s - PLANE_TOUCHDOWN) / 0.03));
  const dip = (s - 0.975) / 0.008;
  if (dip > 0 && dip < 1) deg -= 0.6 * Math.sin(Math.PI * dip);
  return deg * DEG;
}

export type JourneyPose = { x: number; y: number; z: number; heading: number; pitch: number; roll?: number };

/** Same-world camera/vehicle path. The region changes offshore at the midpoint. */
export function journeyPose(
  mode: TravelMode,
  progress: number,
  world?: WorldId,
  coach = 0,
): JourneyPose {
  const p = Math.max(0, Math.min(1, progress));
  if (mode === "plane") {
    const [x, z] = journeyGate(mode, world);
    const s = journeyDistance(p);
    const pitch = planePitch(s);
    const track = planeTrack(s * PLANE_TRACK_LENGTH);
    const v = journeySpeed(p);
    return {
      x: x + track.x,
      // Pivot about the main wheels while the nose is up on the ground.
      y: 1.2 + planeAltitude(s) + Math.max(0, 0.6 * Math.sin(pitch) - 1.2 * (1 - Math.cos(pitch))),
      z: z + 4 + track.z,
      heading: track.heading,
      // Local +Z is the nose: negative X rotation pitches it upwards.
      pitch: -pitch,
      // Bank for the turn (lateral acceleration v²κ over g), rolled in after
      // liftoff and level again before the flare. The track turns left.
      roll:
        -Math.atan(7.4 * v * v * smoothedCurvature(s)) *
        journeyEase((s - 0.1) / 0.06) *
        journeyEase((0.905 - s) / 0.075),
    };
  }
  const rail = railForWorld(world);
  // railPose hands back a fresh object: fill it in rather than copy it
  // (this runs per coach per frame for the whole ride).
  const pose = railPose(p, mode === "train" ? coach * rail.coachTurns : 0, world) as JourneyPose;
  pose.y = mode === "train" ? rail.height : 0.4;
  pose.pitch = 0;
  return pose;
}

/** Trains follow the mounted region's rails, never an interpolated coastline. */
export function journeyRidePose(
  mode: TravelMode,
  progress: number,
  fromWorld: WorldId,
  toWorld: WorldId,
  visibleWorld: WorldId,
  coach = 0,
) {
  if (mode === "train") return journeyPose(mode, progress, visibleWorld, coach);
  const p = Math.max(0, Math.min(1, progress));
  const from = journeyPose(mode, p, fromWorld);
  const to = journeyPose(mode, p, toWorld);
  // Each world's own track while it is in view: the cross-over happens
  // inside the veil, so the jet lands on (not beside) its runway line.
  const blend = journeyEase((p - JOURNEY_SHOT.veilIn[0]) / (JOURNEY_SHOT.veilOut[1] - JOURNEY_SHOT.veilIn[0]));
  const mix = (a: number, b: number) => a + (b - a) * blend;
  return {
    ...from,
    x: mix(from.x, to.x),
    z: mix(from.z, to.z),
    heading: Math.atan2(
      mix(Math.sin(from.heading), Math.sin(to.heading)),
      mix(Math.cos(from.heading), Math.cos(to.heading)),
    ),
  };
}

/** The arrival's apron stairs wait this far out (m), clear of the jet's taxi
 * U-turn into its stand (its right gear and engine swing past their top). */
export const STAIRS_CLEAR = 2.2;
/**
 * The apron stairs of `stand`'s airport (TravelVehicles PassengerStairs, a
 * group at the parked jet's pose) while `shown` is the region drawn: `out`
 * gets the group's position, `dock` 0 waiting clear, 1 at the door. Returns
 * whether they are drawn at all: only in their own region, never at another
 * region's coordinates (where they hung in the sky over the flight).
 */
export function journeyStairs(stand: WorldId, shown: WorldId, dock: number, out: { x: number; y: number; z: number }) {
  const [x, z] = journeyGate("plane", stand);
  out.x = x - STAIRS_CLEAR * (1 - Math.max(0, Math.min(1, dock)));
  out.y = 1.2;
  out.z = z + 4;
  return stand === shown;
}
