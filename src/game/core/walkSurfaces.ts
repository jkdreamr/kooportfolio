/**
 * Things the visitor walks up: the stargazing hill's stairway and summit,
 * and the two steps in front of the village houses. The walking plane stays
 * 2D (canWalk / moveWorld); these give the height of the floor under a
 * walkable point so the avatar can climb onto it, and say where a raised
 * thing is a wall rather than a floor.
 *
 * Heights are the top of what is drawn (the same numbers StargazingHill and
 * VillageBuildings draw with). The floor lookups themselves (walkFloors.ts)
 * load with the hub's outdoor life and install into core/world.
 */
import { STANFORD_TELESCOPE } from "../../shared/stanford-transport";
import type { WorldId } from "./worlds";

/** The lawn top the avatar's feet rest on (its group sits at this y). */
export const GROUND_Y = 0.18;
/** Tallest rise the walker steps up (or down) in one go. Hill risers are
 * 0.29, the village steps 0.19; the hill's sides are a 1.2 m wall. */
export const MAX_STEP = 0.45;

/** The stargazing hill, in its own frame (origin at the foot's centre). */
export const HILL = {
  /** Summit tier radius; the stone pad under the telescope. */
  topRadius: 4.2,
  padY: 2.44,
  padRadius: 2.3,
  padZ: -0.1,
  /** The hill's foot: radius and centre z. */
  footRadius: 6.8,
  footZ: -0.5,
} as const;

/** Where each world's hill stands (Hub draws it at the same spot). */
export function hillCentre(world?: WorldId): readonly [number, number] {
  return world === "stanford" ? STANFORD_TELESCOPE : [-19, -38];
}

/** Eases a drawn height toward the floor: quick going up a riser, a touch
 * slower coming down, never overshooting. Returns the new height. */
export function easeFloor(current: number, target: number, dt: number) {
  if (Math.abs(target - current) > 3) return target; // a teleport
  const rate = target > current ? 16 : 11;
  return target + (current - target) * Math.exp(-rate * dt);
}
