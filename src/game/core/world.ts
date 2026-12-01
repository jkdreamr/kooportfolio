import { GOLF_SITES, golfLandSolids } from "./golfSites";
import { WORLD_BOUNDS } from "../../shared/world-bounds";
import { exposeQa, qaEnabled } from "../../stage/qa";
import { terrainHeightAt } from "./terrain";
import {
  onStanfordLand,
  STANFORD_SHORE_CLEARANCE,
} from "../../shared/stanford-ground";
import { ISLAND_RAIL } from "./islandRail";
import {
  STANFORD_STATION,
  STANFORD_STATION_GATE,
  STANFORD_TELESCOPE,
  STANFORD_TELESCOPE_ENTRY,
  STANFORD_BULLETIN,
  STANFORD_BULLETIN_ENTRY,
} from "../../shared/stanford-transport";
import { forest, koreaForest } from "./scenery";
import { isOnKoreaLand } from "./koreaDistrict";
import {
  KOREA_LANDMARK_DESTINATIONS,
  KOREA_LANDMARK_SOLIDS,
  KOREA_STREET_BUILDINGS,
} from "./koreaLandmarks";
import { KOREA_SIGHT_SOLIDS } from "./koreaSights";
import { KOREA_PLAZA_SOLIDS } from "./koreaPlaza";
import { campusObstacles } from "./campus";
import { POND } from "./pond";
import {
  PHOTO_BOOTH_ENTRY,
  PHOTO_BOOTH_OBSTACLES,
  PHOTO_BOOTH_ORIGIN,
} from "./photoBoothLayout";
import { belongsToWorld, type WorldId } from "./worlds";
import { HOME_COMMUNITY_OBSTACLES } from "../world/CommunityScenery";
import { villageGardenSolids } from "./villageGardens";
import { HOME_GARDEN_OBSTACLES } from "./homeGardens";
import { HOME_DESTINATION_CENTERS } from "./homeLayout";
import { BUILDING_PROPS, propFootprint } from "./buildingProps";
import { FISHING_SPOTS, PRODUCE_CRATE } from "./regionalActivities";
import {
  TOWN_HALL_DOOR,
  TOWN_HALL_FOOTPRINT,
  TOWN_HALL_TOP,
} from "./townHall";
import {
  HOME_AIRPORT_GATE,
  HOME_SHORE_CLEARANCE,
  isHomeLand,
  islandForWorld,
} from "./homeIsland";
import { journeyGate } from "./journey";
import { GROUND_Y, HILL, MAX_STEP, hillCentre } from "./walkSurfaces";
import { railForWorld } from "./islandRail";
import { STANFORD_BUILDINGS, isStanfordTreeSite } from "./stanfordLayout";
import {
  KOREA_WATER_OBSTACLES,
} from "../world/HanRiverBridge";
import {
  KOREA_PARK_OBSTACLES,
  KOREA_PARK_TREES,
} from "../world/KoreaWorldEnvironment";

const villageDoors = [
  {
    id: "skate",
    name: "Skate park",
    x: -50,
    z: 63.8,
    top: 10,
    footprint: [-50, 50, 16, 12] as const,
  },
  {
    id: "theater",
    name: "Cinema",
    x: -38,
    z: -33.8,
    top: 9,
    footprint: [-38, -39, 5, 4] as const,
  },
  {
    id: "badminton",
    name: "Badminton",
    x: -42,
    z: -14.8,
    top: 7,
    footprint: [-42, -20, 5.5, 4.2] as const,
  },
  {
    id: "go",
    name: "Go",
    x: -42,
    z: 23.2,
    top: 7,
    footprint: [-42, 19, 3.6, 2.7] as const,
  },
  {
    id: "writing",
    name: "Writing",
    x: 0,
    z: -42.5,
    top: 7.5,
    footprint: [0, -46, 3.6, 2.5] as const,
  },
  {
    id: "stadium",
    name: "49ers Stadium",
    x: 43,
    z: -16.5,
    top: 8,
    footprint: [43, -21, 4, 3.5] as const,
  },
  {
    id: "boathouse",
    name: "Boathouse",
    x: -22,
    z: 8,
    top: 6.8,
    footprint: [-22, 5, 3.25, 2.1] as const,
  },
  {
    id: "basketball",
    name: "Court",
    x: 23,
    z: 7.2,
    top: 4.3,
    footprint: [23, 4, 3.2, 2.5] as const,
  },
  {
    id: "office",
    name: "Study",
    x: 0,
    z: -19,
    top: 8.1,
    footprint: [0, -22, 3.1, 2.1] as const,
  },
  {
    id: "kappa",
    name: "Kappa Sigma",
    x: -18,
    z: -10.5,
    top: 8.8,
    footprint: [-18, -14, 3.7, 2.7] as const,
  },
  {
    id: "cognition",
    name: "Cognition",
    x: 18,
    z: -10.5,
    top: 7.6,
    footprint: [18, -14, 3.5, 2.6] as const,
  },
  {
    id: "kitchen",
    name: "Kitchen",
    x: -8,
    z: 14.9,
    top: 5.8,
    footprint: [-8, 12, 2.35, 1.95] as const,
  },
  {
    id: "gym",
    name: "Gym",
    x: 8,
    z: 20.3,
    top: 6.2,
    footprint: [8, 17, 2.85, 2.5] as const,
  },
  {
    id: "music",
    name: "Beat Lab",
    x: -11,
    z: -22,
    top: 7,
    footprint: [-11, -25, 3.1, 2.1] as const,
  },
  {
    id: "math",
    name: "Math Lab",
    x: 11,
    z: -22,
    top: 7,
    footprint: [11, -25, 3.1, 2.1] as const,
  },
  // Home only, already in Home's coordinates (see core/townHall.ts).
  {
    id: "townhall",
    name: "Town Hall",
    x: TOWN_HALL_DOOR[0],
    z: TOWN_HALL_DOOR[1],
    top: TOWN_HALL_TOP + 0.6,
    footprint: TOWN_HALL_FOOTPRINT,
  },
] as const;
// Rendered massing, collision and the front step share the same transform.
const largerHouses = new Set<string>([
  "boathouse",
  "office",
  "kappa",
  "cognition",
  "kitchen",
  "gym",
  "music",
  "math",
]);
export const doors = villageDoors.map((door) => {
  const horizontal = largerHouses.has(door.id) ? 1.5 : 1;
  const vertical = horizontal > 1 ? 1.2 : 1;
  const [oldX, oldZ, hx, hz] = door.footprint;
  const [cx, cz] = STANFORD_BUILDINGS[
    door.id as keyof typeof STANFORD_BUILDINGS
  ] ?? [oldX, oldZ];
  const rotation = door.id === "skate" ? Math.PI : 0;
  return {
    ...door,
    x: cx + (door.x - oldX) * horizontal,
    z: cz + (door.z - oldZ) * horizontal * (rotation ? -1 : 1),
    // The label's anchor: over the footprint's centre, at the roof (`top`).
    anchor: [cx, door.top * vertical, cz] as const,
    footprint: [cx, cz, hx * horizontal, hz * horizontal] as const,
    scale: [horizontal, vertical, horizontal] as const,
    rotation,
  };
});
export const landmarks = [
  ...KOREA_LANDMARK_DESTINATIONS,
  {
    id: "airport",
    name: "Airport",
    x: 58,
    z: 61,
    anchor: [58, 8, 52] as const,
  },
  {
    id: "bridge",
    name: "Han River",
    x: 10,
    z: 34,
    anchor: [10, 6, 33] as const,
  },
  {
    id: "photo",
    name: "Photo booth",
    x: PHOTO_BOOTH_ENTRY[0],
    z: PHOTO_BOOTH_ENTRY[1],
    anchor: [PHOTO_BOOTH_ORIGIN[0], 4.2, PHOTO_BOOTH_ORIGIN[2]] as const,
  },
  {
    id: "stargazing",
    name: "Telescope",
    x: -19,
    z: -30,
    anchor: [-19, 10, -38] as const,
  },
  {
    id: "bulletin",
    name: "Bulletin",
    x: 0,
    z: -4.6,
    anchor: [0, 4.6, -6.6] as const,
  },
  {
    id: "campus",
    name: "Stanford",
    x: 20,
    z: 20,
    anchor: [20, 16, 50] as const,
  },
  {
    id: "golf",
    name: "Golf",
    x: GOLF_SITES.stanford.prompt[0],
    z: GOLF_SITES.stanford.prompt[1],
    anchor: [GOLF_SITES.stanford.pavilion[0], 4.5, GOLF_SITES.stanford.pavilion[1]] as const,
  },
  {
    id: "station",
    name: "Train station",
    x: -76,
    z: ISLAND_RAIL.station[1],
    anchor: [-76, 4, ISLAND_RAIL.station[1]] as const,
  },
] as const;
const koreaDoors = doors
  .filter((door) => belongsToWorld(door.id, "korea"))
  .map((door) => {
    if (door.id !== "theater" && door.id !== "cognition") return door;
    const [x, z] = KOREA_STREET_BUILDINGS[door.id];
    const [, originalZ, halfWidth, halfDepth] = door.footprint;
    return {
      ...door,
      x,
      z: z + (door.z - originalZ),
      anchor: [x, door.anchor[1], z] as const,
      footprint: [x, z, halfWidth, halfDepth] as const,
    };
  });
export const doorsInWorld = (world: WorldId) =>
  world === "korea"
    ? koreaDoors
    : doors
        .filter((door) => belongsToWorld(door.id, world))
        .map((door) => {
          const center = world === "home" && HOME_DESTINATION_CENTERS[door.id];
          if (!center) return door;
          const [x, z] = center;
          const dx = x - door.footprint[0],
            dz = z - door.footprint[1];
          return {
            ...door,
            x: door.x + dx,
            z: door.z + dz,
            anchor: [x, door.anchor[1], z] as const,
            footprint: [x, z, door.footprint[2], door.footprint[3]] as const,
          };
        });
export const destinationsInWorld = (world: WorldId) => [
  ...doorsInWorld(world),
  ...landmarks
    .filter((place) => belongsToWorld(place.id, world))
    .map((place) => {
      if (world === "stanford") {
        if (place.id === "station") {
          const [x, z] = STANFORD_STATION_GATE;
          return {
            ...place,
            x,
            z,
            anchor: [STANFORD_STATION[0], 4, z] as const,
          };
        }
        if (place.id === "stargazing") {
          const [x, z] = STANFORD_TELESCOPE_ENTRY;
          return {
            ...place,
            x,
            z,
            anchor: [STANFORD_TELESCOPE[0], 10, STANFORD_TELESCOPE[1]] as const,
          };
        }
        if (place.id === "bulletin") {
          const [x, z] = STANFORD_BULLETIN_ENTRY;
          return {
            ...place,
            x,
            z,
            anchor: [STANFORD_BULLETIN[0], 4.6, STANFORD_BULLETIN[1]] as const,
          };
        }
        return place;
      }
      if (world === "korea" && place.id === "golf") {
        const [x, z] = GOLF_SITES.korea.prompt;
        return { ...place, x, z, anchor: [GOLF_SITES.korea.pavilion[0], 4.5, GOLF_SITES.korea.pavilion[1]] as const };
      }
      if (world !== "home") return place;
      if (place.id === "airport") {
        const [x, z] = HOME_AIRPORT_GATE;
        return { ...place, x, z, anchor: [x, 8, z - 9] as const };
      }
      if (place.id === "station") {
        const [x, z] = journeyGate("train", world);
        return {
          ...place,
          x,
          z,
          anchor: [railForWorld(world).station[0], 4, z] as const,
        };
      }
      return place;
    }),
];
export type PlaceId = (typeof doors)[number]["id"];
const interactionLandmarks = new Map<
  WorldId,
  ReturnType<typeof destinationsInWorld>
>();

/** Resolve static Places once per region, not again in every animation frame. */
/** Metres from (x, z) to the box [cx, cz, halfX, halfZ] (0 inside). */
export const boxGap = (x: number, z: number, b: readonly number[]) =>
  Math.hypot(Math.max(0, Math.abs(x - b[0]) - b[2]), Math.max(0, Math.abs(z - b[1]) - b[3]));
/** Doorless things answer anywhere along them: within this of their footprint. */
export const ZONE_REACH = 1.6;
/** The doorless outdoor things K uses, by footprint ([cx, cz, halfX, halfZ]):
 * the bulletin board and the golf pavilion. */
export function actionZones(world: WorldId): [string, readonly number[]][] {
  return [
    ["read", world === "stanford" ? [...STANFORD_BULLETIN, 2.1, 0.4] : sharedObstacles[1]],
    ...(world === "home" ? [] : [["golf", GOLF_SITES[world].solid] as [string, readonly number[]]]),
  ];
}
/** The airport as one footprint: terminal, apron and the parked jet. */
const airportZones = new Map<WorldId, readonly number[]>();
export function airportZone(world: WorldId): readonly number[] {
  let zone = airportZones.get(world);
  if (!zone) {
    const [gx, gz] = journeyGate("plane", world);
    airportZones.set(world, (zone = [gx, gz - 1, 6.5, 11.5]));
  }
  return zone;
}
const zoneCache = new Map<WorldId, [string, readonly number[]][]>();
export function landmarkActionAt(x: number, z: number, world: WorldId) {
  // Up on the summit, beside the telescope itself.
  if (atTelescope(x, z, world) && walkHeightAt(x, z, world) > 1)
    return "stargazing";
  let places = interactionLandmarks.get(world);
  if (!places) {
    places = destinationsInWorld(world).filter(
      (place) => place.id === "bulletin" || place.id === "stargazing",
    );
    interactionLandmarks.set(world, places);
  }
  let zones = zoneCache.get(world);
  if (!zones) zoneCache.set(world, (zones = actionZones(world)));
  // The nearest wins: each footprint's gap (its old prompt point counts as
  // inside), the stargazing point by distance.
  let best = "",
    gap = ZONE_REACH;
  for (const [id, box] of zones) {
    const d = boxGap(x, z, box);
    if (d < gap) [best, gap] = [id, d];
  }
  for (const place of places) {
    const d = Math.hypot(place.x - x, place.z - z) - 1.9 + ZONE_REACH;
    if (d < gap) [best, gap] = [place.id === "bulletin" ? "read" : "stargazing", d];
  }
  return best;
}

export function isInterior(scene: string) {
  return (
    scene === "secret" ||
    scene === "subway" ||
    doors.some((door) => door.id === scene && scene !== "basketball")
  );
}
const sharedObstacles: ReadonlyArray<readonly number[]> = [
  [POND.x, POND.z, POND.radiusX, POND.radiusZ],
  [0, -6.6, 2.1, 0.4],
  [0, 0, 1.5, 1.5],
];
type Solid = readonly number[];
/** Buildings drawn smaller than their door's footprint (the footprint also
 * places the label and keeps scenery back): walls hug what is drawn. */
const DRAWN_HALF_SIZE: Partial<Record<string, readonly [number, number]>> = {
  skate: [14.6, 11],
  // The pavilion's 0.6 m plinth (BadmintonPavilion: 8 × 9.5); its door and
  // Stanford's frontage street run just past its edge.
  badminton: [4, 4.5],
};
/** What stands in front of a landmark's walls, in its frame (before its
 * scale): door slabs, window sills, column plinths, planters, each
 * [cx, cz, halfX, halfZ] and reaching the visible face, so the walker stops
 * against the door (its prompt is in reach there) instead of inside it. */
const HOUSE_FRONT: readonly Solid[] = [
  // Study / Boathouse (Models House): riveted door, window sills, planters.
  [0, 2.175, 0.92, 0.075],
  [-1.75, 2.325, 0.65, 0.225],
  [1.75, 2.325, 0.65, 0.225],
  [-2.7, 2.72, 0.35, 0.35],
  [2.7, 2.72, 0.35, 0.35],
];
const LAB_FRONT: readonly Solid[] = [[0, 2.305, 0.8, 0.205]];
const arcadeColumns = (z: number, xs: readonly number[]): Solid[] =>
  xs.map((x) => [x, z, 0.25, 0.25]);
const DRAWN_FRONT: Partial<Record<string, readonly Solid[]>> = {
  office: HOUSE_FRONT,
  boathouse: HOUSE_FRONT,
  kitchen: [
    [0, 2.08, 0.73, 0.13],
    [-1.5, 2.15, 0.65, 0.2],
    [1.5, 2.15, 0.65, 0.2],
    [-2.3, 2.1, 0.35, 0.35],
    [2.3, 1.6, 0.35, 0.55],
  ],
  music: LAB_FRONT,
  math: [...LAB_FRONT, ...arcadeColumns(3.4, [-3, -1.1, 1.1, 3])],
  gym: [
    [0, 2.63, 0.73, 0.13],
    [-1.85, 2.69, 0.7, 0.19],
    [1.85, 2.69, 0.7, 0.19],
    ...arcadeColumns(3.5, [-2.75, -1.05, 1.05, 2.75]),
  ],
  kappa: [
    [-1.65, 2.9, 0.325, 0.35],
    [1.65, 2.9, 0.325, 0.35],
  ],
};
/** Models.Bench at (x, z) turned `turn`: its legs, slats and back, as
 * three boxes along its length so a turned bench's corners stay tight. */
function benchSolids(x: number, z: number, turn: number): Solid[] {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  const out: Solid[] = [];
  const parts = Math.abs(s) < 1e-6 || Math.abs(c) < 1e-6 ? 1 : 3;
  for (let i = 0; i < parts; i++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const lx of [-0.85 + (1.7 * i) / parts, -0.85 + (1.7 * (i + 1)) / parts])
      for (const lz of [-0.4, 0.28]) {
        const wx = x + lx * c + lz * s,
          wz = z - lx * s + lz * c;
        x0 = Math.min(x0, wx);
        x1 = Math.max(x1, wx);
        z0 = Math.min(z0, wz);
        z1 = Math.max(z1, wz);
      }
    const r = (n: number) => Math.round(n * 1000) / 1000 + 0;
    out.push([r((x0 + x1) / 2), r((z0 + z1) / 2), r((x1 - x0) / 2), r((z1 - z0) / 2)]);
  }
  return out;
}
/** Furniture and fittings drawn outside any building (benches, the garden
 * fountain's pots, the pond's end stones, the rail platform, the terminal's
 * front step), each matching its drawing. The parked jet stays walkable:
 * its stairs are boarded on foot. */
function fittingSolids(world?: WorldId): Solid[] {
  if (!world) return [];
  // The two benches by the flag on every island (Landscape).
  const out: Solid[] = [...benchSolids(-2.7, 3.4, 0), ...benchSolids(2.8, -2.9, Math.PI)];
  if (world === "home") {
    // The produce crate on the apron by the jet (RegionalActivities).
    out.push([PRODUCE_CRATE[0], PRODUCE_CRATE[1], 0.48, 0.36]);
    // The fountain garden (OutdoorLife Garden): its benches and twelve pots.
    out.push(...benchSolids(-3, 1.8, 0.4), ...benchSolids(3, 1.8, -0.4));
    for (let i = 0; i < 12; i++)
      out.push([
        Math.round(Math.sin((i * Math.PI) / 6) * 2050) / 1000 + 0,
        Math.round(Math.cos((i * Math.PI) / 6) * 2050) / 1000 + 0,
        0.35,
        0.35,
      ]);
  } else {
    // The pond's rim stones reach past its solid at either end.
    for (const side of [-1, 1]) out.push([POND.x + side * 6.3, POND.z, 0.5, 0.45]);
  }
  for (const door of doorsInWorld(world))
    if (door.id === "basketball")
      out.push(...benchSolids(door.footprint[0] + 3.8, door.footprint[1] + 0.4, -Math.PI / 2));
  if (world !== "korea") {
    // The rail station's platform (IslandTrain): a deck, its top (0.85) a
    // fifth value; the walker climbs it by its steps (core/walkFloors). On
    // it, the sign's two posts and the bench.
    const [sx, sz] = railForWorld(world).station;
    out.push([sx - 4.7, sz, 6.2, 2.25, 0.85], [sx - 7.6, sz - 1.7, 0.11, 0.11], [sx - 2.4, sz - 1.7, 0.11, 0.11], [sx - 5, sz - 1.2, 1.9, 0.33]);
  }
  if (world === "korea") {
    // The fishing rods' stands (RegionalActivities), 0.5 square.
    for (const [x, z] of FISHING_SPOTS) out.push([x + 0.9, z, 0.25, 0.25]);
    // Two head-high shrubs on open lawn (measured from the scene: 1.35 tall).
    out.push([-29.5, -31.08, 1.05, 1.31], [68.3, 29.73, 1.2, 0.9]);
  }
  // The terminal's raised front step (WorldTravel Airport), 0.46 high.
  const [gx, gz] = journeyGate("plane", world);
  out.push([gx, gz - 4, 2, 1]);
  return out;
}
/** A world's solids by source, so audits can name what each one is. */
const solidGroupsFor = (world?: WorldId): [string, ReadonlyArray<Solid>][] => [
  [
    "shared",
    world === "home"
      ? [
          ...sharedObstacles.slice(1, 3),
          // The terminal as drawn (x ± 4.4, z −24.4 … −17).
          [HOME_AIRPORT_GATE[0], HOME_AIRPORT_GATE[1] - 8.7, 4.4, 3.6],
        ]
      : [
          // Home's garden fountain (0, 0) is drawn only at Home: elsewhere
          // that square was an invisible wall in the middle of a plaza.
          ...(world === "stanford"
            ? [sharedObstacles[0], [...STANFORD_BULLETIN, 2.1, 0.4]]
            : world === "korea"
              ? sharedObstacles.slice(0, 2)
              : sharedObstacles),
          // Each world's terminal as drawn; Korea keeps its south-bank walk.
          world === "korea"
            ? [58, 52.3, 4.4, 3.7]
            : world === "stanford"
              ? [58, 53.2, 4.4, 4.5]
              : [58, 52, 9, 7],
        ],
  ],
  [
    "forest",
    (world === "home" ? [] : world === "korea" ? koreaForest : forest)
      .filter(({ x, z }) => world !== "stanford" || isStanfordTreeSite(x, z))
      .map((tree) => [tree.x, tree.z, 0.4, 0.4]),
  ],
  ["gardens", world ? villageGardenSolids(world) : []],
  // The golf starter's pavilion (core/golfSites.ts).
  ["golf", !world ? [GOLF_SITES.stanford.solid] : [...(world === "home" ? [] : [GOLF_SITES[world].solid]), ...golfLandSolids(world)]],
  // The legacy all-worlds map keeps its original buildings: the Town Hall
  // stands only in Home's own coordinates.
  [
    "doors",
    (world
      ? doorsInWorld(world)
      : doors.filter((door) => door.id !== "townhall")
    ).map((door) => {
      const drawn = world && DRAWN_HALF_SIZE[door.id];
      if (!drawn) return door.footprint;
      return [door.footprint[0], door.footprint[1], ...drawn];
    }),
  ],
  ["campus", world === undefined || world === "stanford" ? campusObstacles : []],
  ["photoBooth", world === undefined || world === "korea" ? PHOTO_BOOTH_OBSTACLES : []],
  ["koreaWater", world === "korea" ? KOREA_WATER_OBSTACLES : []],
  ["koreaPark", world === "korea" ? KOREA_PARK_OBSTACLES : []],
  ["koreaLandmarks", world === "korea" ? KOREA_LANDMARK_SOLIDS : []],
  ["koreaSights", world === "korea" ? KOREA_SIGHT_SOLIDS : []],
  ["koreaPlaza", world === "korea" ? KOREA_PLAZA_SOLIDS : []],
  [
    "koreaParkTrees",
    world === "korea"
      ? KOREA_PARK_TREES.map(({ p }) => [p[0], p[2], 0.4, 0.4])
      : [],
  ],
  ["homeCommunity", world === "home" ? HOME_COMMUNITY_OBSTACLES : []],
  ["homeGardens", world === "home" ? HOME_GARDEN_OBSTACLES : []],
  ["buildingProps", world === "home" || world === "stanford" ? buildingPropSolids(world) : []],
  ["buildingFronts", world ? buildingFrontSolids(world) : []],
  ["fittings", fittingSolids(world)],
  // Home's and Stanford's lawn dressing: core/villageFill installs it with
  // its art (a lazy chunk), so nothing is solid before it is drawn.
  ["villageFill", (world && lateSolids[world]?.villageFill) || []],
  // The big pond's anchor boulders (world/pondStones), with the same lazy art.
  ["pondStones", (world && lateSolids[world]?.pondStones) || []],
];
/** DRAWN_FRONT in each building group's frame and scale. */
function buildingFrontSolids(world: WorldId): Solid[] {
  return doorsInWorld(world).flatMap((door) =>
    (DRAWN_FRONT[door.id] ?? []).map(([x, z, hw, hd]): Solid => {
      const [sx, , sz] = "scale" in door ? door.scale : [1, 1, 1];
      const [fx, fz] = door.footprint;
      return [fx + x * sx, fz + z * sz, hw * sx, hd * sz];
    }),
  );
}
/** Barrels, crates, tubs and the rowboat beside the landmarks, from the list
 * that draws them, in each building group's frame and scale. */
function buildingPropSolids(world: "home" | "stanford"): Solid[] {
  return doorsInWorld(world).flatMap((door) =>
    (BUILDING_PROPS[world][door.id] ?? []).flatMap((prop) => {
      const f = propFootprint(prop);
      if (!f) return [];
      const [sx, , sz] = "scale" in door ? door.scale : [1, 1, 1];
      const [fx, fz] = door.footprint;
      return [[fx + f[0] * sx, fz + f[1] * sz, f[2] * sx, f[3] * sz]];
    }),
  );
}
const lateSolids: Partial<Record<WorldId, Record<string, readonly Solid[]>>> = {};
/** Adds a world's lazily drawn solids (core/villageFill). */
export function setLateSolids(world: WorldId, solids: readonly Solid[], source = "villageFill") {
  lateSolids[world] = { ...lateSolids[world], [source]: solids };
  regionalObstacles[world] = obstaclesFor(world);
}
const obstaclesFor = (world?: WorldId): ReadonlyArray<Solid> =>
  solidGroupsFor(world).flatMap(([, solids]) => solids);
const regionalObstacles = {
  home: obstaclesFor("home"),
  stanford: obstaclesFor("stanford"),
  korea: obstaclesFor("korea"),
  all: obstaclesFor(),
};
/** Every solid footprint [cx, cz, halfX, halfZ] of a world (walls get
 * WALK_PAD more on every side). QA overlays and collision tests read it. */
export const solidsInWorld = (world?: WorldId) =>
  regionalObstacles[world ?? "all"];
/** The same solids, labelled by source (QA overlays, tests). */
export const solidSourcesInWorld = (world?: WorldId) =>
  solidGroupsFor(world).flatMap(([source, solids]) =>
    solids.map((solid) => ({ source, solid })),
  );
/** Padding added around every solid: the player's radius. */
export const WALK_PAD = 0.3;
if (qaEnabled())
  exposeQa({
    walk: { solidsInWorld, solidSourcesInWorld, canStand, walkHeightAt, terrainHeightAt, WALK_PAD },
  });
/** Walkable floor, ignoring the stargazing hill (see canWalk / canStand).
 * `stand`: a deck (a solid with its top as a fifth value) is a floor. */
function onFloor(x: number, z: number, world?: WorldId, stand?: boolean) {
  const island = islandForWorld(world),
    solids = regionalObstacles[world ?? "all"];
  if (
    // A deck is its own floor, out past the lawn's edge.
    !(
      stand &&
      solids.some(
        ([cx, cz, w, d, top]) =>
          top && Math.abs(x - cx) <= w && Math.abs(z - cz) <= d,
      )
    ) &&
    ((world === "stanford" && !onStanfordLand(x, z, STANFORD_SHORE_CLEARANCE)) ||
    x < WORLD_BOUNDS.minX ||
    x > WORLD_BOUNDS.maxX ||
    z < WORLD_BOUNDS.minZ ||
    z > WORLD_BOUNDS.maxZ ||
    (world === "korea"
      ? !isOnKoreaLand(x, z, 0.35)
      : ((x - island.centerX) / island.radiusX) ** 2 +
          ((z - island.centerZ) / island.radiusZ) ** 2 >
        1) ||
    // Home's coves bite into the old ellipse; its headlands stay scenery.
    (world === "home" && !isHomeLand(x, z, HOME_SHORE_CLEARANCE)))
  )
    return false;
  return !solids.some(
    ([cx, cz, w, d, top]) =>
      !(stand && top) &&
      Math.abs(x - cx) < w + WALK_PAD &&
      Math.abs(z - cz) < d + WALK_PAD,
  );
}
/** Inside the stargazing hill's old solid square: scenery, NPC posts and
 * planting treat the whole hill as solid. */
function onHill(x: number, z: number, world?: WorldId) {
  const [cx, cz] = hillCentre(world);
  return Math.abs(x - cx) < 6.3 && Math.abs(z - cz) < 6.3;
}
/** Ground-level walkable land (scenery, planting and NPC posts use this:
 * the hill, its stairs and its summit count as solid). */
export function canWalk(x: number, z: number, world?: WorldId) {
  return onFloor(x, z, world) && !onHill(x, z, world);
}
/** Raised floors (core/walkFloors installs them): floor top at a point,
 * NaN on a wall, undefined on plain lawn. */
type FloorAt = (x: number, z: number, world?: WorldId) => number | undefined;
let floorAt: FloorAt = () => undefined;
/** Decks are floors once their floor lookups are in (core/walkFloors);
 * until then they are solid. */
let decks: boolean | undefined;
export function setWalkFloors(floors: FloorAt, withDecks?: boolean) {
  floorAt = floors;
  decks = withDecks;
}
/** Where the player can stand: canWalk plus the hill's stairway and summit. */
export function canStand(x: number, z: number, world?: WorldId) {
  if (!onFloor(x, z, world, decks)) return false;
  const floor = floorAt(x, z, world);
  return floor === undefined ? !onHill(x, z, world) : !Number.isNaN(floor);
}
/** Floor top under a standable point, as a lift above the lawn (0 on the
 * ground; up to ~2.3 on the hill's summit). */
export function walkHeightAt(x: number, z: number, world?: WorldId) {
  const floor = floorAt(x, z, world);
  return floor === undefined || Number.isNaN(floor) ? 0 : floor - GROUND_Y;
}
/** One move from (x, z) to (nx, nz) is allowed: standable, and no riser
 * taller than MAX_STEP (the hill's slopes are walls, its stairs are not). */
function stepOk(x: number, z: number, nx: number, nz: number, world?: WorldId) {
  return (
    canStand(nx, nz, world) &&
    Math.abs(walkHeightAt(nx, nz, world) - walkHeightAt(x, z, world)) <=
      MAX_STEP
  );
}
/** On the hill's summit close enough to the telescope to look through it. */
export function atTelescope(x: number, z: number, world?: WorldId) {
  const [cx, cz] = hillCentre(world);
  return Math.hypot(x - cx, z - cz - HILL.padZ) < HILL.padRadius + 0.6;
}
export function moveWorld(
  x: number,
  z: number,
  dx: number,
  dz: number,
  world?: WorldId,
): [number, number] {
  // Small substeps prevent tunnelling even after a long frame.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
  for (let i = 0; i < steps; i++) {
    if (stepOk(x, z, x + dx / steps, z, world)) x += dx / steps;
    if (stepOk(x, z, x, z + dz / steps, world)) z += dz / steps;
  }
  return [x, z];
}
/** A straight walk from (x0, z0) to (x1, z1) the walker can make: every
 * 0.1 sample standable, with 0.15 to either side every 0.2 (the walker steps x then z,
 * so a line grazing a corner would snag) and no riser over MAX_STEP. */
export function walkable(x0: number, z0: number, x1: number, z1: number, world?: WorldId) {
  const length = Math.hypot(x1 - x0, z1 - z0),
    steps = Math.max(1, Math.ceil(length / 0.1)),
    sx = ((z1 - z0) / Math.max(1e-9, length)) * 0.15,
    sz = ((x0 - x1) / Math.max(1e-9, length)) * 0.15;
  let y = walkHeightAt(x0, z0, world);
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps,
      z = z0 + ((z1 - z0) * i) / steps;
    if (!canStand(x, z, world) || (i % 2 === 0 && i < steps && (!canStand(x + sx, z + sz, world) || !canStand(x - sx, z - sz, world))))
      return false;
    if (i % 2 === 0 || i === steps) {
      const h = walkHeightAt(x, z, world);
      if (Math.abs(h - y) > MAX_STEP) return false;
      y = h;
    }
  }
  return true;
}
/** String-pull a findPath result (walkTo does, for a click): from each kept point skip as far along it as a
 * straight walk reaches (up to 24 points; no staircase zigzag). */
export function smoothPath(start: [number, number], path: [number, number][], world?: WorldId) {
  const out: [number, number][] = [];
  let from = start;
  for (let i = 0; i < path.length; ) {
    const last = path[path.length - 1];
    if (walkable(from[0], from[1], last[0], last[1], world)) {
      out.push(last);
      break;
    }
    let lo = i,
      hi = Math.min(path.length - 1, i + 24);
    if (hi > lo && walkable(from[0], from[1], path[hi][0], path[hi][1], world)) lo = hi;
    else
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (walkable(from[0], from[1], path[mid][0], path[mid][1], world)) lo = mid;
        else hi = mid;
      }
    from = path[lo];
    out.push(from);
    i = lo + 1;
  }
  return out;
}
export function findPath(
  start: [number, number],
  end: [number, number],
  world?: WorldId,
): [number, number][] {
  const grid = 0.6,
    key = (x: number, z: number) => `${x},${z}`;
  let sx = Math.round(start[0] / grid),
    sz = Math.round(start[1] / grid);
  const ex = Math.round(end[0] / grid),
    ez = Math.round(end[1] / grid);
  const clear = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0,
      dz = z1 - z0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05));
    for (let step = 1; step <= steps; step++)
      if (!canStand(x0 + (dx * step) / steps, z0 + (dz * step) / steps, world))
        return false;
    return true;
  };
  const connected = (x: number, z: number) =>
    clear(start[0], start[1], x * grid, z * grid);
  // Reaching a seed can need a turn (e.g. the gap between a western Korea tree
  // and crop bed), which a straight check rejects. A single bend through a
  // walkable elbow still connects the start to the grid.
  const bend = (x: number, z: number, elbows: [number, number][]) => {
    for (const [ex, ez] of elbows)
      if (
        clear(start[0], start[1], ex, ez) &&
        clear(ex, ez, x * grid, z * grid)
      )
        return [ex, ez] as [number, number];
    return null;
  };
  let entry: [number, number] | null = null;
  if (!connected(sx, sz)) {
    // A valid off-grid position can round into two adjoining walls (e.g. the
    // photo booth's back corner). Seed A* on the same walkable side instead.
    const nearby = Array.from({ length: 25 }, (_, i) => [
      sx + (i % 5) - 2,
      sz + Math.floor(i / 5) - 2,
    ]);
    nearby.sort(
      (a, b) =>
        Math.hypot(a[0] * grid - start[0], a[1] * grid - start[1]) -
        Math.hypot(b[0] * grid - start[0], b[1] * grid - start[1]),
    );
    const seed = nearby.find(([x, z]) => connected(x, z));
    if (seed) [sx, sz] = seed;
    else {
      const elbows: [number, number][] = nearby.map(([x, z]) => [
        x * grid,
        z * grid,
      ]);
      for (const [x, z] of nearby) {
        // The axis elbows cover most turns; a neighbouring cell covers the rest.
        entry =
          bend(x, z, [
            [x * grid, start[1]],
            [start[0], z * grid],
          ]) ?? bend(x, z, elbows);
        if (entry) {
          [sx, sz] = [x, z];
          break;
        }
      }
      if (!entry) return [];
    }
  }
  type Node = { x: number; z: number; cost: number; f: number };
  const open: Node[] = [],
    seen = new Map<string, number>(),
    parents = new Map<string, string>();
  const before = (a: Node, b: Node) =>
    a.f < b.f || (a.f === b.f && a.cost > b.cost);
  const push = (node: Node) => {
    let index = open.push(node) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!before(open[index], open[parent])) break;
      [open[index], open[parent]] = [open[parent], open[index]];
      index = parent;
    }
  };
  const pop = () => {
    const node = open[0],
      last = open.pop()!;
    if (open.length) {
      open[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1,
          right = left + 1;
        if (left >= open.length) break;
        const next =
          right < open.length && before(open[right], open[left]) ? right : left;
        if (!before(open[next], open[index])) break;
        [open[next], open[index]] = [open[index], open[next]];
        index = next;
      }
    }
    return node;
  };
  push({ x: sx, z: sz, cost: 0, f: 0 });
  seen.set(key(sx, sz), 0);
  for (let n = 0; n < 24000 && open.length; n++) {
    // Prefer progress toward the goal within the same A* contour. Otherwise
    // long district routes exhaust the search budget exploring a flat rectangle.
    // A heap keeps longer river/airport detours cheap instead of re-sorting
    // the whole frontier on every step and freezing the main thread.
    const cur = pop(),
      ck = key(cur.x, cur.z);
    if (cur.cost !== seen.get(ck)) continue;
    if (Math.hypot(cur.x - ex, cur.z - ez) <= 1) {
      const out: [number, number][] = [[cur.x * grid, cur.z * grid]];
      let k = ck;
      while (parents.has(k)) {
        k = parents.get(k)!;
        const [x, z] = k.split(",").map(Number);
        out.unshift([x * grid, z * grid]);
      }
      // Keep the entry segment; skipping it can cut back through the corner.
      const route =
        Math.hypot(start[0] - sx * grid, start[1] - sz * grid) > 0.0001
          ? out
          : out.slice(1);
      return entry ? [entry, ...route] : route;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = cur.x + dx,
        z = cur.z + dz,
        k = key(x, z),
        cost = cur.cost + 1;
      if (
        !canStand(x * grid, z * grid, world) ||
        (seen.get(k) ?? Infinity) <= cost
      )
        continue;
      seen.set(k, cost);
      parents.set(k, ck);
      push({ x, z, cost, f: cost + Math.abs(x - ex) + Math.abs(z - ez) });
    }
  }
  return [];
}
