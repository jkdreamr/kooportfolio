import { describe, expect, it } from "vitest";
import { JOURNEY_SHOT } from "../src/game/core/journey";
import { journeyPose, planeAltitude } from "../src/game/core/journeyPath";
import { flightState, newFlightState } from "../src/game/core/flight";

const DEG = 180 / Math.PI;

describe("jet flight model", () => {
  it("parks exactly as before at both ends", () => {
    for (const p of [0, 1]) {
      const pose = journeyPose("plane", p);
      expect(pose.y).toBe(1.2);
      expect(pose.pitch === 0).toBe(true);
      expect(pose.roll === 0).toBe(true);
    }
  });

  it("keeps altitude continuous and attitude changes small at 600 steps", () => {
    let prev = journeyPose("plane", 0);
    for (let i = 1; i <= 600; i++) {
      const pose = journeyPose("plane", i / 600);
      expect(pose.y).toBeGreaterThanOrEqual(1.2 - 1e-9);
      expect(Math.abs(pose.y - prev.y)).toBeLessThan(0.6);
      expect(Math.abs(pose.pitch - prev.pitch) * DEG).toBeLessThanOrEqual(0.6);
      expect(Math.abs(pose.roll ?? 0) * DEG).toBeLessThanOrEqual(25.2);
      // Bank follows the turn: left wing down (roll < 0) while the heading
      // grows, right wing down only in the brief right veer after take-off.
      expect((pose.roll ?? 0) * (pose.heading - prev.heading)).toBeLessThanOrEqual(1e-12);
      prev = pose;
    }
  });

  it("ties wheels, reversers and contrails to where the jet is", () => {
    const st = newFlightState();
    for (let i = 0; i <= 600; i++) {
      const f = flightState(i / 600, st);
      if (f.wow) expect(Math.abs(journeyPose("plane", i / 600).roll ?? 0)).toBe(0);
      if (f.altitude < 3) expect(f.gear).toBeGreaterThan(0.9999);
      if (f.reverse > 0) expect(f.wow).toBe(true);
      if (f.contrail > 0) expect(f.altitude).toBeGreaterThanOrEqual(30);
      expect(planeAltitude(f.s)).toBe(f.altitude);
    }
  });

  it("touches down exactly once per ride at any step size", () => {
    for (const fps of [30, 60, 144, 600]) {
      const st = newFlightState();
      let touches = 0;
      const steps = Math.round(JOURNEY_SHOT.rideSeconds.plane * fps);
      for (let i = 0; i <= steps; i++) if (flightState(i / steps, st).touchdown) touches++;
      // Holding still afterwards never repeats it.
      for (let i = 0; i < 5; i++) if (flightState(1, st).touchdown) touches++;
      expect(touches).toBe(1);
    }
  });

  it("runs takeoff thrust, a quieter cruise and idle after the reversers", () => {
    const st = newFlightState();
    expect(flightState(0.02, st).throttle).toBe(1);
    expect(flightState(0.5, st).throttle).toBe(0.75);
    expect(flightState(0.99, st).throttle).toBe(0.2);
    expect(flightState(0.5, st).gear).toBe(0);
  });
});
