import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  WALK_PAD,
  canStand,
  solidSourcesInWorld,
} from "../src/game/core/world";
import { KOREA_MARKET, KOREA_PICNIC } from "../src/game/core/koreaDistrict";
import { HOME_AIRPORT_GATE } from "../src/game/core/homeIsland";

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

/** Solids checked by eye, where the downward raycast cannot see the art. */
const REVIEWED: { world: string; why: string; match: (row: Row) => boolean }[] = [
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
    why: "market canopy posts, 0.14 m square: thinner than the grid",
    match: ({ source, solid }) => source === "koreaPark" && solid[2] === 0.07,
  },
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
