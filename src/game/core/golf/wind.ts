/**
 * Seeded wind (PLAN_GOLF §4.5): a round has a base direction and speed in
 * the course's range; each hole turns it by the hole's bearing and a seeded
 * spread; each stroke varies the speed ±10%. Constant during a shot; what
 * the HUD shows is what the sim uses.
 */
import type { CourseTuning } from "./types";

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mix = (...n: number[]) => n.reduce((h, v) => Math.imul(h ^ (v + 0x9e3779b9), 0x85ebca6b) >>> 0, 0x12345);

export type Wind = {
  /** Speed at 10 m, m/s. */
  speed: number;
  /** Bearing the wind blows toward, in the hole's frame (0 = −Z, down the hole). */
  toward: number;
  /** Vector toward (+x, +z), m/s. */
  x: number;
  z: number;
};

/** `bearing`: the hole's compass heading of play (radians), so one round's
 * wind meets each hole from a different side. */
export function windFor(t: CourseTuning, roundSeed: number, holeIndex: number, strokeIndex: number, bearing = 0): Wind {
  const round = mulberry32(mix(roundSeed, 7));
  const baseSpeed = t.windRange[0] + round() * (t.windRange[1] - t.windRange[0]);
  const baseDir = t.windFrom + (round() - 0.5) * 0.6;
  const hole = mulberry32(mix(roundSeed, 11, holeIndex));
  const dir = baseDir - bearing + (hole() * 2 - 1) * t.windSpread;
  const holeSpeed = baseSpeed * (0.85 + hole() * 0.3);
  const stroke = mulberry32(mix(roundSeed, 13, holeIndex, strokeIndex));
  const speed = Math.max(0, Math.min(t.windRange[1], holeSpeed * (0.9 + stroke() * 0.2)));
  return { speed, toward: dir, x: Math.sin(dir) * speed, z: -Math.cos(dir) * speed };
}
