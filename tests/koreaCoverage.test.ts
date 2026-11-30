import { describe, expect, it } from "vitest";
import { airportZone, boxGap, canStand, solidsInWorld } from "../src/game/core/world";
import { outdoorSeats } from "../src/game/core/seatPlaces";
import { KOREA_FILL } from "../src/game/core/koreaPlaza";
import { roadFootprints } from "../src/game/world/env/roads";
import { KOREA_PROPS } from "../src/game/world/korea/koreaProps";

/**
 * No extreme empty spaces on Korea: on a 1 m grid of everywhere the walker
 * can stand (the asphalt street and the paved walks excepted: they are for
 * walking, and the airport's apron is for the jet), every spot is within EMPTY_REACH of something drawn there (a
 * solid's footprint, a seat, a prop that answers K, a picnic mat). The live
 * census (raycast against the drawn scene, QA builds) is stricter; this one
 * holds the layout to it. Any region left over is listed with its reason.
 */
const EMPTY_REACH = 6;
const MAX_REGION = 12;
/** Regions allowed to stay open, by a cell inside them. */
// Each is dressed with drawn things that have no solid (the live census,
// which raycasts the drawn scene, finds them within reach: evidence
// ws-korea2 after-korea-census.json).
const LIVE = "drawn decor without solids: the live census finds nothing empty here";
const EXCEPTIONS: { at: readonly [number, number]; why: string }[] = [
  { at: [-17, 55], why: LIVE }, // south-bank lawn
  { at: [-11, 16], why: LIVE }, // between the plaza walk and the street
  { at: [19, 21], why: LIVE }, // the bridgehead
  { at: [38, 50], why: LIVE }, // the south promenade by the pier
  { at: [51, 15], why: LIVE }, // east of the picnic deck
  { at: [71, 50], why: "the verge between the east promenade and the island's rim: a strip about 2 m wide, too narrow to dress" },
];

describe("korea has no big empty patches", () => {
  it(`every walkable spot off the walks is within ${EMPTY_REACH} m of something`, () => {
    const roads = roadFootprints("korea");
    // The airport's apron is where the jet taxis (tests/jetClearance): open
    // by design, with its terminal and fittings.
    const apron = airportZone("korea");
    const onRoad = (x: number, z: number) => roads.some(([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2);
    const marks: (readonly [number, number])[] = [];
    for (const [cx, cz, w, d] of solidsInWorld("korea")) for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) marks.push([cx + sx * w, cz + sz * d]);
    for (const s of outdoorSeats("korea")) marks.push([s.x, s.z]);
    for (const p of KOREA_PROPS) marks.push([p.at[0], p.at[1]]);
    marks.push(...KOREA_FILL.mats);
    const grid = new Map<number, (readonly [number, number])[]>();
    for (const m of marks) {
      const k = Math.floor(m[0] / 8) * 1000 + Math.floor(m[1] / 8);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push(m);
    }
    const far = (x: number, z: number) => {
      const bx = Math.floor(x / 8),
        bz = Math.floor(z / 8);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [px, pz] of grid.get((bx + i) * 1000 + bz + j) ?? []) if (Math.hypot(px - x, pz - z) <= EMPTY_REACH) return false;
      return true;
    };
    const empty = new Set<number>();
    for (let x = -85; x <= 85; x++) for (let z = -60; z <= 105; z++) if (canStand(x, z, "korea") && !onRoad(x, z) && boxGap(x, z, apron) > 4 && far(x, z)) empty.add(x * 1000 + z);
    const regions: { size: number; at: [number, number] }[] = [];
    const seen = new Set<number>();
    for (const start of empty) {
      if (seen.has(start)) continue;
      const stack = [start];
      seen.add(start);
      let size = 0;
      while (stack.length) {
        const c = stack.pop()!;
        size++;
        for (const d of [1000, -1000, 1, -1])
          if (empty.has(c + d) && !seen.has(c + d)) {
            seen.add(c + d);
            stack.push(c + d);
          }
      }
      const x = Math.round(start / 1000);
      regions.push({ size, at: [x, start - x * 1000] });
    }
    const big = regions.filter((r) => r.size > MAX_REGION && !EXCEPTIONS.some((e) => Math.hypot(e.at[0] - r.at[0], e.at[1] - r.at[1]) < 6));
    expect(big, JSON.stringify(big)).toEqual([]);
  });
});
