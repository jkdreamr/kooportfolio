import { journeyDistance, journeyEase } from "./journey";
import { journeySpeed, planeAltitude, PLANE_LIFTOFF, PLANE_TOUCHDOWN } from "./journeyPath";

/** What the jet is doing at a point of the ride, for its parts, lights,
 * vapour and engine sound. `flightState` writes into `out` (no allocation). */
export type FlightState = {
  phase: "roll" | "rotate" | "climb" | "cruise" | "descent" | "flare" | "rollout";
  /** Track distance (0–1); also how `touchdown` finds its crossing. */
  s: number;
  /** Height above the apron. */
  altitude: number;
  /** 0–1 engine thrust: takeoff 1, cruise 0.75, descent 0.35, flare 0.3,
   * reverse 0.9, then idle 0.2. */
  throttle: number;
  /** 0–1 of cruise speed. */
  speed: number;
  /** 1 down … 0 up. */
  gear: number;
  /** Weight on wheels. */
  wow: boolean;
  /** 0–1 thrust-reverser sleeves open. */
  reverse: number;
  /** 0–1 spoiler panels raised. */
  spoilers: number;
  /** 0–1 wing vapour pulse at rotation and in the flare. */
  vapour: number;
  /** 0–1 contrail strength (cold air at cruise height). */
  contrail: number;
  /** True on the one call where the track crosses the touchdown point. */
  touchdown: boolean;
};

export const newFlightState = (): FlightState => ({
  phase: "roll",
  s: 0,
  altitude: 0,
  throttle: 0,
  speed: 0,
  gear: 1,
  wow: true,
  reverse: 0,
  spoilers: 0,
  vapour: 0,
  contrail: 0,
  touchdown: false,
});

const pulse = (s: number, a: number, b: number) => (s > a && s < b ? Math.sin((Math.PI * (s - a)) / (b - a)) : 0);

export function flightState(p: number, out: FlightState): FlightState {
  const q = Math.max(0, Math.min(1, p));
  const s = journeyDistance(q);
  const alt = planeAltitude(s);
  out.touchdown = out.s < PLANE_TOUCHDOWN && s >= PLANE_TOUCHDOWN;
  out.s = s;
  out.altitude = alt;
  out.wow = s <= PLANE_LIFTOFF || s >= PLANE_TOUCHDOWN;
  out.phase =
    s < 0.036
      ? "roll"
      : s < PLANE_LIFTOFF
        ? "rotate"
        : s < 0.36
          ? "climb"
          : s < 0.64
            ? "cruise"
            : s < 0.9
              ? "descent"
              : s < PLANE_TOUCHDOWN
                ? "flare"
                : "rollout";
  out.speed = journeySpeed(q) * 0.82;
  out.gear = Math.min(1, 1 - journeyEase((s - 0.14) / 0.04) + journeyEase((s - 0.8) / 0.06));
  out.reverse = journeyEase((s - 0.955) / 0.004) * journeyEase((0.994 - s) / 0.006);
  out.spoilers = journeyEase((s - PLANE_TOUCHDOWN) / 0.006) * (1 - journeyEase((s - 0.985) / 0.012));
  out.vapour = Math.max(pulse(s, 0.05, 0.1), pulse(s, 0.91, PLANE_TOUCHDOWN));
  out.contrail = Math.max(0, Math.min(1, (alt - 30) / 4));
  const phase = out.phase;
  out.throttle =
    phase === "cruise"
      ? 0.75
      : phase === "descent"
        ? 0.35
        : phase === "flare"
          ? 0.3
          : phase === "rollout"
            ? out.reverse > 0.05
              ? 0.9
              : 0.2
            : 1;
  return out;
}
