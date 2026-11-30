import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { airportZone, canStand, solidsInWorld } from "../src/game/core/world";
import { installWalkFloors } from "../src/game/core/walkFloors";
import { installFillSolids } from "../src/game/core/villageFill";
import { hillCentre } from "../src/game/core/walkSurfaces";

/**
 * No extreme empty spaces: on Home and Stanford, no open stretch of lawn or
 * paving larger than MAX_AREA may lie farther than REACH from anything drawn
 * (a prop, a tree, a lamp, a building's edge), except the open spaces that
 * are meant to be open. tests/fixtures/fill-coverage.json is measured from
 * the live scene by scripts/qa/fill-coverage.mjs; run it again (on a QA
 * build) when the villages' dressing or walls change.
 */
const REACH = 5;
const MAX_AREA = 20;
type World = "home" | "stanford";
type Rect = readonly [number, number, number, number];
const box = ([cx, cz, hw, hd]: readonly number[]): Rect => [cx, cz, hw, hd];
const EXCEPTIONS: Record<World, { why: string; rect: Rect }[]> = {
  home: [
    { why: "the telescope hill: its slopes and summit are the view", rect: [...hillCentre("home"), 7, 7] },
    { why: "the airport apron: kept clear for the parked jet", rect: box(airportZone("home")) },
  ],
  stanford: [
    { why: "the telescope hill: its slopes and summit are the view", rect: [...hillCentre("stanford"), 7, 7] },
    { why: "the airport apron: kept clear for the parked jet", rect: box(airportZone("stanford")) },
    { why: "the Oval: an open lawn by design", rect: [20.5, 33.5, 6, 5.5] },
  ],
};

type Census = { x0: number; z0: number; rows: string[] };
const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/fill-coverage.json", import.meta.url), "utf8"),
) as Record<World, Census>;

installWalkFloors();
installFillSolids();

function regions(world: World) {
  const { x0, z0, rows } = fixture[world];
  const props: [number, number][] = [];
  const open: [number, number][] = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] === "#") props.push([x0 + i, z0 + j]);
      else if (row[i] === ".") open.push([x0 + i, z0 + j]);
  });
  // Every solid is something drawn: its corners and middle count too.
  for (const [cx, cz, w, d] of solidsInWorld(world))
    for (const [dx, dz] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) props.push([cx + dx * w, cz + dz * d]);
  const grid = new Map<number, [number, number][]>();
  const key = (i: number, j: number) => i * 1000 + j;
  for (const p of props) {
    const k = key(Math.floor(p[0] / 8), Math.floor(p[1] / 8));
    const list = grid.get(k);
    if (list) list.push(p);
    else grid.set(k, [p]);
  }
  const far = new Set<number>();
  for (const [x, z] of open) {
    let best = Infinity;
    const bx = Math.floor(x / 8),
      bz = Math.floor(z / 8);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [px, pz] of grid.get(key(bx + i, bz + j)) ?? []) best = Math.min(best, Math.hypot(px - x, pz - z));
    if (best > REACH) far.add(key(x, z));
  }
  const out: { area: number; centre: [number, number] }[] = [];
  const seen = new Set<number>();
  for (const start of far) {
    if (seen.has(start)) continue;
    seen.add(start);
    const stack = [start];
    let area = 0,
      sx = 0,
      sz = 0;
    while (stack.length) {
      const k = stack.pop()!;
      const x = Math.round(k / 1000),
        z = k - x * 1000;
      area++;
      sx += x;
      sz += z;
      for (const n of [k + 1000, k - 1000, k + 1, k - 1])
        if (far.has(n) && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
    }
    out.push({ area, centre: [Math.round(sx / area), Math.round(sz / area)] });
  }
  return out;
}

describe("no extreme empty spaces", () => {
  for (const world of ["home", "stanford"] as const) {
    it(`${world}: the census matches the walkable ground (else re-run scripts/qa/fill-coverage.mjs)`, () => {
      const { x0, z0, rows } = fixture[world];
      let cells = 0,
        same = 0;
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          cells++;
          if ((row[i] !== " ") === canStand(x0 + i, z0 + j, world)) same++;
        }
      });
      expect(same / cells).toBeGreaterThan(0.97);
    });
    it(`${world}: no open region over ${MAX_AREA} m² farther than ${REACH} m from anything, but the listed ones`, () => {
      const bad = regions(world).filter(
        ({ area, centre: [x, z] }) =>
          area > MAX_AREA &&
          !EXCEPTIONS[world].some(({ rect: [cx, cz, hw, hd] }) => Math.abs(x - cx) <= hw && Math.abs(z - cz) <= hd),
      );
      expect(bad).toEqual([]);
    });
  }
});
