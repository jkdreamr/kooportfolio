import { ISLAND_RAIL, railForWorld } from "./islandRail";
import type { TravelMode } from "./travel";
import type { WorldId } from "./worlds";
import { HOME_AIRPORT_GATE } from "./homeIsland";

export const AIRPORT_GATE = [58, 61] as const;
export const STATION_GATE = [-73, ISLAND_RAIL.station[1]] as const;
export const journeyGate = (
  mode: TravelMode,
  world?: WorldId,
): readonly [number, number] =>
  mode === "plane"
    ? world === "home"
      ? HOME_AIRPORT_GATE
      : AIRPORT_GATE
    : [railForWorld(world).station[0] + 3, railForWorld(world).station[1]];

/** Zero velocity and acceleration at either end of a movement. */
export function journeyEase(progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  return p * p * p * (p * (p * 6 - 15) + 10);
}

// Integrate a smooth acceleration ramp, with a steady-speed cruise between
// the ramps. A whole-trip ease would concentrate too much speed at the middle.
export function journeyDistance(p: number): number {
  const ramp = 0.18;
  if (p > 1 - ramp) return 1 - journeyDistance(1 - p);
  if (p >= ramp) return (p - ramp / 2) / (1 - ramp);
  const t = p / ramp;
  return (ramp * (t ** 3 - 0.5 * t ** 4)) / (1 - ramp);
}

/* ------------------------------------------------ one continuous shot (B7) */

/**
 * The ride as one shot (ride progress p, 0–1):
 *  0.00–0.30 depart: the camera eases from the boarding framing to a chase
 *  0.30–0.44 veil in: fog closes to cloud, locked to the sky's horizon colour
 *  0.44–0.56 hold: only sky, cloud wisps and the vehicle; the world swaps at
 *            0.50, and only while fully veiled
 *  0.56–0.70 veil out over the destination
 *  0.70–1.00 approach and touch down (the depart mirrored)
 * The sky's hour moves along a cruise curve over 0.15–0.85, so the light
 * changes slowly and never in a step.
 */
export const JOURNEY_SHOT = {
  chaseIn: [0, 0.3],
  veilIn: [0.3, 0.44],
  swap: 0.5,
  veilOut: [0.56, 0.7],
  chaseOut: [0.7, 1],
  hour: [0.15, 0.85],
  /** Chase framing behind and above the vehicle (world units). */
  chaseBack: 14,
  chaseUp: 5,
  chaseFov: 50,
  /** Veiled fog (view depth): the vehicle 14 m away stays readable. */
  veilNear: 8,
  veilFar: 60,
  /** The train runs along the coast, so land can be nearer the lens than
   * the train: its veil is a full sea-fog white-out (train included), and
   * only the streaming wisps carry the motion through the swap. */
  trainVeilNear: 0.5,
  trainVeilFar: 3,
  /** Cap on holding the swap until the destination has been drawn. */
  holdCap: 2.5,
  /** Ride length in seconds (the Travel panel quotes the same numbers). */
  rideSeconds: { plane: 18, train: 14 },
  /** Reduced motion: whole ride, and the fog cross-fade at the midpoint. */
  reducedSeconds: 6,
  reducedVeilSeconds: 0.4,
} as const;

const ramp01 = (p: number, [a, b]: readonly [number, number]) =>
  journeyEase((p - a) / (b - a));

/** Signed shortest way round the clock from `from` to `to`, in (−12, 12]. */
export function shortestArc(from: number, to: number) {
  const d = ((((to - from) % 24) + 24) % 24);
  return d > 12 ? d - 24 : d;
}

/** Ease with zero velocity and acceleration at both ends and a steady
 * middle (peak speed 1.22× the mean, not 1.875× as a plain smootherstep). */
export const cruiseEase = (p: number) => journeyDistance(Math.max(0, Math.min(1, p)));

/** Veil (0 clear → 1 only sky) at ride progress `p`. Reduced motion: a short
 * cross-fade either side of the midpoint of a `seconds`-long ride. */
export function journeyVeil(p: number, reduced = false, seconds: number = JOURNEY_SHOT.reducedSeconds) {
  if (reduced) {
    const half = JOURNEY_SHOT.reducedVeilSeconds / seconds / 2;
    const d = Math.abs(p - JOURNEY_SHOT.swap);
    return 1 - journeyEase((d - half * 0.5) / (half * 0.5));
  }
  if (p <= JOURNEY_SHOT.veilIn[1]) return ramp01(p, JOURNEY_SHOT.veilIn);
  if (p < JOURNEY_SHOT.veilOut[0]) return 1;
  return 1 - ramp01(p, JOURNEY_SHOT.veilOut);
}

/** The world swaps only behind a complete veil. */
export const canSwapWorld = (veil: number) => veil >= 0.999;

/** Ride progress for a clock reading. Until the world has swapped it never
 * passes the swap point (where the veil is complete, reduced or not), so a
 * long frame cannot step over the narrow fully-veiled window. */
export function rideProgress(seconds: number, rideSeconds: number, swapped: boolean) {
  const p = Math.min(1, Math.max(0, seconds / rideSeconds));
  return swapped ? p : Math.min(p, JOURNEY_SHOT.swap);
}

/** Cancel, once the veil is up: swap back if this journey swapped (or the
 * store already shows another region). The `world` prop lags the store by
 * a render, so it cannot decide. */
export const cancelSwapsBack = (arrived: boolean, storeWorld: WorldId, from: WorldId) =>
  arrived || storeWorld !== from;

/** Chase-camera weight (0 boarding/overview framing → 1 chase). */
export function journeyChase(p: number, reduced = false) {
  if (reduced) return 0;
  if (p <= JOURNEY_SHOT.chaseIn[1]) return ramp01(p, JOURNEY_SHOT.chaseIn);
  if (p < JOURNEY_SHOT.chaseOut[0]) return 1;
  return 1 - ramp01(p, JOURNEY_SHOT.chaseOut);
}

const wrap24 = (h: number) => ((h % 24) + 24) % 24;
/** The sky's hour along the ride: origin hour → destination hour the short
 * way round, on the cruise curve. */
export function journeyHour(p: number, from: number, to: number) {
  const [a, b] = JOURNEY_SHOT.hour;
  return wrap24(from + shortestArc(from, to) * cruiseEase((p - a) / (b - a)));
}
