/**
 * The raised floors' shapes (core/walkSurfaces has the numbers): which
 * points of the stargazing hill are tread, summit or wall, and the village
 * houses' front steps. `installWalkFloors` hands them to core/world, whose
 * canStand / walkHeightAt / moveWorld then climb them; until it runs the
 * hill is simply solid. Installed by Hub at engine load (a few hundred
 * bytes), so the stairs climb before the hill's art chunk arrives.
 */
import { doors, doorsInWorld, setWalkFloors } from "./world";
import { HILL, hillCentre } from "./walkSurfaces";
import type { WorldId } from "./worlds";

/** The hill's stairway, summit and furniture, in its own frame (core/
 * walkSurfaces has the parts the camera and the telescope prompt need). */
export const HILL_PARTS = {
  steps: 8,
  /** Step i: centred at z = firstZ − i·run, its tread at firstTop + i·rise.
   * The flight is as steep as the mound (it climbs over the slope, never
   * into it) and the last step is a landing that meets the summit. */
  firstZ: 6.55,
  run: 0.36,
  firstTop: 0.355,
  rise: 0.29,
  stepDepth: 0.73,
  stepWidth: 2.25,
  /** Where the top landing ends, meeting the summit tier. */
  landingZ: 3.3,
  /** Summit tier top and centre z. */
  topY: 2.35,
  topZ: -0.8,
  /** The summit bench (local) and its turn. */
  bench: [-3.1, -1.9, 0.5] as const,
  /** The sign by the stairs: centre x, z and half extents. */
  sign: [3.2, 5.3, 1.45, 0.25] as const,
} as const;

/** Step i of the stairway as drawn: centre z, depth and tread height (each
 * step is a block from the lawn up to its tread). */
export function hillStep(i: number) {
  const S = HILL_PARTS;
  const z = S.firstZ - i * S.run;
  const top = S.firstTop + i * S.rise;
  if (i < S.steps - 1) return { z, depth: S.stepDepth, top };
  const front = z + S.stepDepth / 2;
  return { z: (front + S.landingZ) / 2, depth: front - S.landingZ, top };
}

/** Walker radius kept clear of the hill's edges and the telescope. */
const PAD = 0.3;
/** Half width of the stair corridor (inside the lamp posts at ±1.65). */
const STAIR_HALF = HILL_PARTS.stepWidth / 2 - 0.2;
/** Walkable summit radius (from the tier centre). */
const SUMMIT = HILL.topRadius - PAD - 0.15;
/** The tripod's solid core around the pad centre. */
const TRIPOD = 1.15 + PAD;

/** Height of the hill's floor at a local point: a stair tread, the summit
 * or the pad. NaN where the hill is a wall (its slopes, the tripod, the
 * bench, the sign); `undefined` off the hill altogether. */
export function hillFloorAt(lx: number, lz: number): number | undefined {
  const foot = Math.hypot(lx, lz - HILL.footZ);
  const front = HILL_PARTS.firstZ + HILL_PARTS.stepDepth / 2;
  const [sx, sz, shx, shz] = HILL_PARTS.sign;
  if (Math.abs(lx - sx) < shx + PAD && Math.abs(lz - sz) < shz + PAD) return NaN;
  // Stair treads: the visible top of step i runs from its front edge back to
  // the next step's front edge; the last runs on to the summit.
  const onStairs = Math.abs(lx) <= STAIR_HALF && lz <= front && lz >= HILL_PARTS.landingZ - 0.4;
  if (!onStairs && foot > HILL.footRadius + PAD) return undefined;
  let floor = NaN;
  if (onStairs) {
    const i = Math.min(HILL_PARTS.steps - 1, Math.max(0, Math.floor((front - lz) / HILL_PARTS.run)));
    floor = HILL_PARTS.firstTop + i * HILL_PARTS.rise;
  }
  if (Math.hypot(lx, lz - HILL_PARTS.topZ) <= SUMMIT) {
    const pad = Math.hypot(lx, lz - HILL.padZ);
    if (pad < TRIPOD) return NaN;
    const [bx, bz, turn] = HILL_PARTS.bench;
    // The bench (1.7 × 0.6, turned) is solid.
    const dx = lx - bx,
      dz = lz - bz;
    const ux = dx * Math.cos(turn) - dz * Math.sin(turn),
      uz = dx * Math.sin(turn) + dz * Math.cos(turn);
    if (Math.abs(ux) < 0.85 + PAD * 0.5 && Math.abs(uz) < 0.3 + PAD * 0.5) return NaN;
    const top = pad <= HILL.padRadius ? HILL.padY + 0.07 : HILL_PARTS.topY;
    floor = Number.isNaN(floor) ? top : Math.max(floor, top);
  }
  return floor;
}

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

/** Floor top (world y) at a point: a tread, the summit, a house step; NaN
 * where the hill is a wall; undefined on plain lawn. */
export function walkFloorAt(x: number, z: number, world?: WorldId): number | undefined {
  const [cx, cz] = hillCentre(world);
  const hill = hillFloorAt(x - cx, z - cz);
  if (hill !== undefined) return hill;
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

export function installWalkFloors() {
  setWalkFloors(walkFloorAt);
}
