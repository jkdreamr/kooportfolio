/**
 * The raised floors' shapes (core/walkSurfaces has the numbers): which
 * points of the stargazing hill are tread, summit or wall, the raised decks
 * (the rail platform and its steps, the Oval, the Hangang picnic deck) and,
 * from core/walkSteps, the buildings' front steps. `installWalkFloors` hands
 * them to core/world, whose canStand / walkHeightAt / moveWorld then climb
 * them. It loads and runs with the hill's art (OutdoorLife); until then the
 * hill and the decks are simply solid (core/walkSteps covers the steps).
 */
import { setWalkFloors, solidsInWorld } from "./world";
import { stepFloorAt } from "./walkSteps";
import { GROUND_Y, HILL, MAX_STEP, hillCentre } from "./walkSurfaces";
import { railForWorld } from "./islandRail";
import { campusStops } from "./campus";
import { KOREA_PICNIC } from "./koreaDistrict";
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

/** Raised decks, [cx, cz, halfX, halfZ, top (world y)], a sixth value for an
 * ellipse: the world's deck solids (the rail platform) and these low ones,
 * stepped straight onto. A deck taller than a step is a wall from below,
 * WALK_PAD out, except where another deck (its steps) meets it. */
function lowDecks(world?: WorldId): number[][] {
  if (world === "korea") {
    // The Hangang picnic deck and its two mats (CommunityScenery).
    const [x, z] = KOREA_PICNIC;
    return [
      [x, z, 7, 7.5, 0.31],
      [x - 2, z - 3, 1.8, 1.4, 0.37],
      [x + 3, z + 3, 1.8, 1.4, 0.37],
    ];
  }
  if (!world) return [];
  // The station's three steps up to the platform (IslandTrain).
  const [sx, sz] = railForWorld(world).station;
  const out = [0.68, 0.51, 0.34].map((top, i) => [sx + 1.85 + i * 0.7, sz, 0.35, 2, top]);
  // Stanford's Oval, its lawn raised inside the path (CampusDistrictArt).
  if (world === "stanford") out.push([...campusStops.oval, 6.9, 4.9, 0.365, 1]);
  return out;
}
const decks = new Map<string, readonly (readonly number[])[]>();
function deckAt(x: number, z: number, world?: WorldId) {
  const key = world ?? "all";
  let list = decks.get(key);
  if (!list) decks.set(key, (list = [...solidsInWorld(world).filter((s) => s.length > 4), ...lowDecks(world)]));
  // The platform's track edge: the coaches run past it.
  const [sx, sz] = railForWorld(world).station;
  if (world !== "korea" && Math.abs(x - sx + 10.15) < 0.75 + PAD && Math.abs(z - sz) < 2.25 + PAD) return NaN;
  let top: number | undefined,
    wall = false;
  for (const [cx, cz, hw, hd, t, round] of list) {
    const dx = Math.abs(x - cx),
      dz = Math.abs(z - cz);
    if (round ? (dx / hw) ** 2 + (dz / hd) ** 2 <= 1 : dx <= hw && dz <= hd) top = Math.max(top ?? t, t);
    else if (t - GROUND_Y > MAX_STEP && dx < hw + PAD && dz < hd + PAD) wall = true;
  }
  return top ?? (wall ? NaN : undefined);
}

/** Floor top (world y) at a point: a tread, the summit, a house step, a
 * deck; NaN where the hill or a deck is a wall; undefined on plain lawn. */
export function walkFloorAt(x: number, z: number, world?: WorldId): number | undefined {
  const [cx, cz] = hillCentre(world);
  return hillFloorAt(x - cx, z - cz) ?? stepFloorAt(x, z, world) ?? golfFloor.at?.(x, z, world) ?? deckAt(x, z, world);
}
/** The golf holes' sculpted ground (world/golfHole.ts, in its lazy chunk). */
export const golfFloor: { at?: typeof walkFloorAt } = {};

/** Installed with the hill's art (OutdoorLife): the hill, the steps, the
 * decks. Until then core/walkSteps has the steps and decks stay solid. */
export function installWalkFloors() {
  setWalkFloors(walkFloorAt, true);
}
