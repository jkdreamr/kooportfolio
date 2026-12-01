import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  WALK_PAD,
  canStand,
  doorsInWorld,
  solidSourcesInWorld,
  walkHeightAt,
} from "../src/game/core/world";
import { BUILDING_PROPS, propFootprint } from "../src/game/core/buildingProps";
import { installWalkFloors } from "../src/game/core/walkFloors";
import { KOREA_MARKET, KOREA_PICNIC } from "../src/game/core/koreaDistrict";
import { BIKE_RACK_SOLIDS } from "../src/game/core/bikeRacks";
import { HOME_AIRPORT_GATE } from "../src/game/core/homeIsland";
import { PRODUCE_CRATE } from "../src/game/core/regionalActivities";
import { WORKOUT_SOLIDS } from "../src/game/core/workoutStations";
import { KOREA_FILL } from "../src/game/core/koreaPlaza";
import { FILL_SOLIDS, installFillSolids, placeRect, VILLAGE_FILL, type FillKind } from "../src/game/core/villageFill";

// The lawn dressing's solids arrive with its lazy art; the audit measures
// the scene once it is drawn.
installFillSolids();

/**
 * Invisible walls: every solid must stand under something drawn and hug it
 * (WALK_PAD, the player's radius, plus the audit's 0.2 m sampling grid).
 * tests/fixtures/walk-drawn.json is measured from the live scene by
 * scripts/qa/walk-solids.mjs; when a solid moves or is added, run it again
 * (on a QA build) so the new solid is measured too.
 */
type Row = {
  source: string;
  solid: number[];
  water?: boolean;
  cover?: number;
  drawn?: number[] | null;
  excess?: number;
};
const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/walk-drawn.json", import.meta.url), "utf8"),
) as Record<"home" | "stanford" | "korea", Row[]>;
const WORLDS = ["home", "stanford", "korea"] as const;
/** WALK_PAD past the drawn edge, plus the 0.2 m grid and rounding. */
const MAX_EXCESS = WALK_PAD + 0.45;
const r = (n: number) => Math.round(n * 100) / 100;
const near = (s: number[], x: number, z: number, d = 0.05) =>
  Math.abs(s[0] - x) < d && Math.abs(s[1] - z) < d;

/** The lawn dressing's kind behind a villageFill solid. */
const fillKind = (world: string, solid: number[]): FillKind | undefined =>
  world === "home" || world === "stanford"
    ? VILLAGE_FILL[world].find(([kind, x, z, turn]) =>
        (FILL_SOLIDS[kind] ?? []).some((rect) => placeRect(x, z, turn, rect).every((v, i) => Math.abs(v - solid[i]) < 0.01)),
      )?.[0]
    : undefined;

/** Solids checked by eye, where the downward raycast cannot see the art. */
const REVIEWED: { world: string; why: string; match: (row: Row) => boolean }[] = [
  ...WORLDS.map((world) => ({
    world,
    why: "the golf hole's land past the coast (core/golfSites land): a deck whose floor is the sculpted ground (core/walkFloors golfFloor; tests/golfCorner.test.ts walks it), not a wall",
    match: ({ source, solid }: Row) => source === "golf" && solid[4] === 99,
  })),
  {
    world: "korea",
    why: "public bike docks (riverside, plaza): the rear halves are thin tyres, stays and mudguards the 0.2 m grid falls between (close-up screenshots)",
    match: ({ source, solid }) =>
      source === "koreaPark" && [0, 2].some((i) => near(solid, BIKE_RACK_SOLIDS.korea[i][0], BIKE_RACK_SOLIDS.korea[i][1])),
  },
  {
    world: "korea",
    why: "riverside benches: slatted seats the 0.2 m grid falls between (probed by hand)",
    match: ({ source, solid }) => source === "koreaPark" && solid[1] === 53.5,
  },
  {
    world: "korea",
    why: "workout posts and dip bars: drawn by WorkoutYard, which is not raycastable (screenshot after-korea-yard)",
    match: ({ source, solid }) => source === "koreaPark" && solid[1] === 3.4,
  },
  {
    world: "korea",
    why: "the yard's park machines, tree, bench and board: WorkoutYard again, thin rods the raycast mostly misses (ws-korea2 after-yard screenshot)",
    match: ({ source, solid }) => source === "koreaPark" && WORKOUT_SOLIDS.some((w) => near(solid, w[0], w[1])),
  },
  {
    world: "korea",
    why: "the benches dressing Korea's emptier corners: slatted seats the 0.2 m grid falls between, as the riverside benches",
    match: ({ source, solid }) => source === "koreaPlaza" && KOREA_FILL.benches.some(([x, z]) => near(solid, x, z)),
  },
  {
    world: "korea",
    why: "market canopy posts, 0.14 m square: thinner than the grid",
    match: ({ source, solid }) => source === "koreaPark" && solid[2] === 0.07,
  },
  ...(["home", "stanford"] as const).flatMap((world) => [
    {
      world,
      why: "lawn bike racks: hoops and parked bikes are thin rings and tubes the 0.2 m grid falls between (walk-view screenshots after-*-walk*)",
      match: ({ source, solid }: Row) => source === "villageFill" && fillKind(world, solid) === "rack",
    },
    {
      world,
      why: "the playground swing: a frame of thin legs round two seats; you do not walk through a swing (screenshot after-home-walk0)",
      match: ({ source, solid }: Row) => source === "villageFill" && fillKind(world, solid) === "swing",
    },
    {
      world,
      why: "the little pond: water you should not wade into; the audit sees only its low rim stones",
      match: ({ source, solid }: Row) => source === "villageFill" && fillKind(world, solid) === "pond",
    },
  ]),
  {
    world: "home",
    why: "pergola post, drawn in the same loop as its three measured siblings",
    match: ({ source, solid }) => source === "homeCommunity" && near(solid, 4.7, 6.3),
  },
];

describe("walk solids hug what is drawn", () => {
  for (const world of WORLDS) {
    it(`${world}: the measured fixture matches the code's solids`, () => {
      const current = solidSourcesInWorld(world).map(({ source, solid }) => ({
        source,
        solid: solid.map(r),
      }));
      expect(
        fixture[world].map(({ source, solid }) => ({ source, solid })),
        "solids changed: run scripts/qa/walk-solids.mjs on a QA build",
      ).toEqual(current);
    });

    it(`${world}: no solid without art, none past its art by more than the player radius`, () => {
      const bad = fixture[world].filter(
        (row) =>
          !row.water &&
          !REVIEWED.some((entry) => entry.world === world && entry.match(row)) &&
          (!row.drawn || (row.excess ?? Infinity) > MAX_EXCESS),
      );
      expect(bad).toEqual([]);
    });
  }
});

describe("former invisible walls are open", () => {
  const open: [string, (typeof WORLDS)[number], number, number][] = [
    // Home's garden fountain square was solid in the other two villages.
    ["Korea plaza (no fountain)", "korea", 0, 0],
    ["Stanford quad (no fountain)", "stanford", 0, 0],
    // A market stall's aisle, under the canopy between counter and shelf.
    ["Korea market aisle", "korea", KOREA_MARKET.stalls[0], KOREA_MARKET.z],
    // Beside each terminal, where the old box reached past the walls.
    ["Stanford terminal's west side", "stanford", 53, 50],
    ["Home terminal's west side", "home", HOME_AIRPORT_GATE[0] - 4.9, HOME_AIRPORT_GATE[1] - 8.7],
    // The ends of a picnic table and of the bike rack.
    ["Korea picnic table end", "korea", 31 + 2.25, -6.5],
    ["Korea bike rack side", "korea", KOREA_PICNIC[0] - 9 + 1.85, KOREA_PICNIC[1] - 3],
  ];
  for (const [name, world, x, z] of open)
    it(name, () => expect(canStand(x, z, world)).toBe(true));
});

/**
 * The opposite error: something drawn at body height where the walker can
 * stand (a barrel, a stoop, a door slab). tests/fixtures/walk-open.json is
 * written by the same script's open pass; every touching cluster of 0.25 m
 * cells it finds (four cells or more) must be listed here with a reason.
 */
type Open = { cells: number; box: number[]; low: number; what: string[] };
const openFixture = JSON.parse(
  readFileSync(new URL("./fixtures/walk-open.json", import.meta.url), "utf8"),
) as Record<(typeof WORLDS)[number], Open[]>;
const OPEN_REVIEWED: { why: string; match: (c: Open) => boolean }[] = [
  {
    why: "overhead: tree crowns, eaves, awnings, signs and the Sungnyemun arch at or above 1.25 m (the avatar stands 1.31 m; canopy is soft)",
    match: (c) => c.low >= 1.25,
  },
  {
    why: "Stanford's Oval and the Hangang decks are walk floors now (core/walkFloors); what is left is the Oval's ten-sided rim just past the floor's ellipse, 0.19 m over the shoes",
    match: (c) => c.low <= 0.38 && c.what.every((w) => /(Cylinder 13\.68x|Icosahedron 0\.9|Box 3\.6x0\.05|Cylinder 1\.[13]\dx0\.\d+x1\.\d+)/.test(w)),
  },
  {
    why: "the Han River's own life and grounds (vendors, bins, its park), owned by the river work",
    match: (c) => c.what.some((w) => /han-river|hangang/.test(w)),
  },
  {
    why: "the parked jet: boarded on foot up its stairs (tests/journey walks into the cabin), so it stays open",
    match: (c) => /^(passenger-stairs<)?island-airport (Box #356a67|Box #d6d4c5|Box #a9b2b9|Buffer #a9b2b9|Sphere #ece5cf)/.test(c.what[0]),
  },
  {
    why: "Memorial Church's low front step (0.42 m, under a step's height): its reading spot stands there",
    match: (c) => c.what[0].startsWith("- Box 4.29x0.26x0.52"),
  },
  {
    why: "a bush's skirt on the north bank, 0.93 m up: soft foliage brushed past",
    match: (c) => c.cells <= 8 && c.what[0].startsWith("korea-environment Buffer 1.89x1.45x2.13"),
  },
  {
    why: "a riverside cyclist caught mid-lane: riders move (parked bikes stand in their dock solids)",
    match: (c) => c.what.every((w) => w.startsWith("bikes ")),
  },
];

installWalkFloors();
describe("nothing drawn at body height where the walker stands", () => {
  for (const world of WORLDS)
    it(`${world}: every open cluster is fixed or reviewed`, () => {
      const bad = openFixture[world].filter(
        (c) => c.cells >= 4 && !OPEN_REVIEWED.some((entry) => entry.match(c)),
      );
      expect(bad).toEqual([]);
    });

  it("every barrel, crate, tub and boat beside a landmark is solid out to its rim", () => {
    for (const world of ["home", "stanford"] as const)
      for (const door of doorsInWorld(world))
        for (const prop of BUILDING_PROPS[world][door.id] ?? []) {
          const f = propFootprint(prop);
          if (!f) continue;
          const [sx, , sz] = door.scale;
          const x = door.footprint[0] + f[0] * sx,
            z = door.footprint[1] + f[1] * sz;
          const reach = [f[2] * sx + WALK_PAD - 0.05, f[3] * sz + WALK_PAD - 0.05];
          for (const [dx, dz] of [[0, 0], [reach[0], 0], [-reach[0], 0], [0, reach[1]], [0, -reach[1]]])
            expect(canStand(x + dx, z + dz, world), `${world} ${door.id} ${prop.kind}`).toBe(false);
        }
  });

  it("the Study's blue door stops the walker at its face, on the stoop, with the door in reach", () => {
    const study = doorsInWorld("home").find((door) => door.id === "office")!;
    const [fx, fz] = study.footprint;
    // The riveted leaf's face: 2.25 in the cabin's frame, scaled 1.5.
    const face = fz + 2.25 * 1.5;
    expect(canStand(fx, face + WALK_PAD - 0.05, "home")).toBe(false);
    expect(canStand(fx, face + WALK_PAD + 0.05, "home")).toBe(true);
    expect(walkHeightAt(fx, face + WALK_PAD + 0.05, "home")).toBeGreaterThan(0.4);
    expect(Math.hypot(study.x - fx, study.z - face - WALK_PAD)).toBeLessThan(1.9);
  });
});

describe("nothing floats", () => {
  it("every landmark prop stands on the ground (0.2) or on the crate below it", () => {
    for (const world of ["home", "stanford"] as const)
      for (const [id, props] of Object.entries(BUILDING_PROPS[world]))
        for (const prop of props) {
          if (Math.abs(prop.p[1] - 0.2) < 1e-6) continue;
          const below = props.find(
            (q) =>
              q !== prop &&
              q.kind === "crate" &&
              Math.abs(q.p[1] + (q.size ?? 0.6) - prop.p[1]) < 0.02 &&
              Math.hypot(q.p[0] - prop.p[0], q.p[2] - prop.p[2]) < (q.size ?? 0.6) / 2,
          );
          expect(below, `${world} ${id} ${prop.kind} at ${prop.p[1]}`).toBeDefined();
        }
  });
  it("the produce crate sits on the apron by the jet, solid, clear of its stairs", () => {
    const [x, z] = PRODUCE_CRATE;
    expect(canStand(x, z, "home")).toBe(false);
    expect(canStand(x + 0.48 + WALK_PAD + 0.05, z, "home")).toBe(true);
  });
});
