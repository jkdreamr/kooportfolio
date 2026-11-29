/**
 * The rules, simplified honestly (PLAN_GOLF §4.9): score names, maximum
 * score, penalty-area and unplayable drops, the lie under a resting ball.
 * Pure.
 */
import { heightAt, surfaceAt } from "./terrain";
import type { Hole, Lie, Surface, Vec2 } from "./types";

/** Two club-lengths (a driver is about 1.15 m). */
export const CLUB_LENGTHS = 2.3;
/** A ball at rest this close to the cup is tapped in (one more stroke). */
export const TAP_IN = 0.25;

export const maxScore = (par: number) => par * 2;

export function scoreName(strokes: number, par: number) {
  if (strokes === 1) return "Hole in one";
  const d = strokes - par;
  if (d <= -3) return "Albatross";
  if (d === -2) return "Eagle";
  if (d === -1) return "Birdie";
  if (d === 0) return "Par";
  if (d === 1) return "Bogey";
  if (d === 2) return "Double bogey";
  return `+${d}`;
}
export const toParText = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : `${n}`);

const GRASS: readonly Surface[] = ["fairway", "firstCut", "rough", "fringe", "tee"];
const PREFER: Partial<Record<Surface, number>> = { fairway: 0, tee: 0, firstCut: 1, fringe: 1, rough: 2, deep: 4, bunker: 5 };

/**
 * A drop point within two club-lengths of `ref`, not nearer `pin` than
 * `ref`, on grass (§4.9). Falls back to back-on-the-line relief (keeping
 * `ref` between the pin and the drop) when no grass is within reach.
 */
export function dropPoint(hole: Hole, ref: Vec2, pin: Vec2, allow: readonly Surface[] = GRASS): Vec2 {
  const limit = Math.hypot(ref[0] - pin[0], ref[1] - pin[1]);
  let best: Vec2 | null = null,
    bestScore = Infinity;
  for (let r = 0.3; r <= CLUB_LENGTHS + 1e-9; r += 0.4)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = ref[0] + Math.cos(a) * r,
        z = ref[1] + Math.sin(a) * r;
      if (Math.hypot(x - pin[0], z - pin[1]) < limit) continue;
      const s = surfaceAt(hole, x, z);
      if (!allow.includes(s)) continue;
      const score = (PREFER[s] ?? 3) * 10 + r;
      if (score < bestScore) {
        bestScore = score;
        best = [x, z];
      }
    }
  if (best) return best;
  // Back on the line from the pin through the reference point.
  const dx = ref[0] - pin[0],
    dz = ref[1] - pin[1];
  const l = Math.hypot(dx, dz) || 1;
  for (let d = 1; d < 80; d += 1) {
    const x = ref[0] + (dx / l) * d,
      z = ref[1] + (dz / l) * d;
    if (allow.includes(surfaceAt(hole, x, z))) return [x, z];
  }
  return [hole.tee[0], hole.tee[1]];
}

/** The lie at rest: surface plus slope along the aim and across it. */
export function lieAt(hole: Hole, x: number, z: number, aim: number, plugged = false): Lie {
  const surface = surfaceAt(hole, x, z);
  const fx = Math.sin(aim),
    fz = -Math.cos(aim);
  const e = 0.6;
  const up = (heightAt(hole, x + fx * e, z + fz * e) - heightAt(hole, x - fx * e, z - fz * e)) / (2 * e);
  // A right-hander stands left of the ball (seen down the line): the ball
  // is above the feet when the ground rises from the left toward the right.
  const rx = -fz,
    rz = fx;
  const side = (heightAt(hole, x + rx * e, z + rz * e) - heightAt(hole, x - rx * e, z - rz * e)) / (2 * e);
  return { surface, up, side, plugged };
}

/** Bunker within 30 m of the green centre counts as greenside. */
export const isGreenside = (hole: Hole, x: number, z: number) =>
  Math.hypot(x - hole.green.x, z - hole.green.z) < Math.max(hole.green.rx, hole.green.rz) + 22;

export function lieText(lie: Lie) {
  const names: Record<Surface, string> = {
    cup: "Holed",
    green: "Green",
    fringe: "Fringe",
    bunker: "Bunker",
    water: "Water",
    penalty: "Penalty area",
    rock: "Rock",
    path: "Cart path",
    tee: "Tee",
    fairway: "Fairway",
    firstCut: "First cut",
    rough: "Rough",
    deep: "Deep rough",
    ob: "Out of bounds",
  };
  let text = names[lie.surface];
  if (lie.plugged) text += " · plugged";
  if (lie.surface !== "green" && lie.surface !== "tee") {
    if (lie.side > 0.06) text += " · ball above feet";
    else if (lie.side < -0.06) text += " · ball below feet";
    else if (lie.up > 0.07) text += " · uphill lie";
    else if (lie.up < -0.07) text += " · downhill lie";
  }
  return text;
}
