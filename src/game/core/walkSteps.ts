/**
 * The buildings' front steps (house and landmark stoops): floor heights
 * from the first frame. Hub installs them at engine load; core/walkFloors
 * (the hill and the decks, with the hill's art) folds them in later.
 */
import { doors, doorsInWorld, setWalkFloors } from "./world";
import type { WorldId } from "./worlds";

/** The village houses' front steps, in each shell's frame (Steps in
 * VillageBuildings): z of the upper step and its width. */
export const HOUSE_STEPS: Readonly<Record<string, { z: number; width: number }>> = {
  kappa: { z: 3.1, width: 3.2 },
  cognition: { z: 3.1, width: 2 },
  kitchen: { z: 2.2, width: 2 },
  gym: { z: 2.8, width: 2.3 },
};

/** Floor height on a house's front steps at a point in its frame, or
 * undefined off them. Upper step: w × 0.8 at z, top 0.475; lower: (w+0.4)
 * × 1 at z+0.35, top 0.285. */
export function houseStepAt(id: string, lx: number, lz: number): number | undefined {
  const steps = HOUSE_STEPS[id];
  if (!steps) return undefined;
  if (Math.abs(lx) <= steps.width / 2 && Math.abs(lz - steps.z) <= 0.4) return 0.475;
  if (Math.abs(lx) <= steps.width / 2 + 0.2 && Math.abs(lz - steps.z - 0.35) <= 0.5) return 0.285;
  return undefined;
}

/** Other landmarks' front steps, in each building's frame (before its
 * scale): [x0, x1, z0, z1, top], the higher tread first. */
type Tread = readonly [number, number, number, number, number];
const CABIN_STOOP: readonly Tread[] = [
  // House in world/Models: upper block 1.8 × 1 at z 2.58, lower 2.1 × 0.7 at z 3.
  [-0.9, 0.9, 2.08, 3.08, 0.52],
  [-1.05, 1.05, 2.65, 3.35, 0.28],
];
const LAB_STEPS: readonly Tread[] = [
  // LabDoor in world/LabBuildings.
  [-0.95, 0.95, 1.935, 2.785, 0.42],
  [-1.15, 1.15, 2.05, 3.35, 0.275],
];
export const FRONT_STEPS: Readonly<Record<string, readonly Tread[]>> = {
  office: CABIN_STOOP,
  boathouse: CABIN_STOOP,
  music: LAB_STEPS,
  math: LAB_STEPS,
  go: [
    [-1.15, 1.15, 2.3, 3.1, 0.525],
    [-1.3, 1.3, 2.8, 3.5, 0.295],
  ],
  writing: [
    [-1, 1, 2.4, 3.2, 0.465],
    [-1.2, 1.2, 2.55, 3.65, 0.33],
  ],
  stadium: [[-1.15, 1.15, 3.1, 4.2, 0.45]],
  // One 0.53 block (MovieTheater): the walker treads it at MAX_STEP, its
  // shoes a few centimetres into the top.
  theater: [[-1.8, 1.8, 4, 5.4, 0.45]],
};
/** Floor height on a landmark's front steps (its frame), or undefined. */
export function frontStepAt(id: string, lx: number, lz: number): number | undefined {
  for (const [x0, x1, z0, z1, top] of FRONT_STEPS[id] ?? [])
    if (lx >= x0 && lx <= x1 && lz >= z0 && lz <= z1) return top;
  return undefined;
}

type StepDoor = { id: string; footprint: readonly number[]; scale: readonly number[] };
const stepDoors = new Map<string, readonly StepDoor[]>();
function stepDoorsIn(world?: WorldId): readonly StepDoor[] {
  const key = world ?? "all";
  let list = stepDoors.get(key);
  if (!list) {
    list = (world ? doorsInWorld(world) : doors).filter(
      (door) => door.id in HOUSE_STEPS || door.id in FRONT_STEPS,
    ) as readonly StepDoor[];
    stepDoors.set(key, list);
  }
  return list;
}

/** Floor top (world y) on a building's front steps, or undefined. */
export function stepFloorAt(x: number, z: number, world?: WorldId): number | undefined {
  for (const door of stepDoorsIn(world)) {
    const [fx, fz, , hz] = door.footprint;
    if (Math.abs(z - fz) > hz + 2.5 || Math.abs(x - fx) > 3) continue;
    // Shells are drawn scaled (the larger houses 1.5× wide, 1.2× tall).
    const [h, v] = door.scale;
    const lx = (x - fx) / h,
      lz = (z - fz) / h;
    const step = houseStepAt(door.id, lx, lz) ?? frontStepAt(door.id, lx, lz);
    if (step !== undefined) return step * v;
  }
  return undefined;
}

export function installStepFloors() {
  setWalkFloors(stepFloorAt);
}
