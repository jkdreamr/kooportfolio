/**
 * Golf on the islands (PLAN_GOLF §2.1), engine side and data only: where
 * each island's starter's pavilion stands, where its prompt is, and the
 * solid it adds (the pavilion and the cart parked beside it). The courses themselves load in the lazy golf chunk.
 */
import type { WorldId } from "./worlds";

/** `land`: the hole's ground past the coast (world/golfHole.ts golfLand, a
 * test holds them equal), as decks whose floor is the hole's own
 * (core/walkFloors golfFloor): unreachable until that floor loads. */
export const GOLF_SITES = {
  home: {
    land: [
      [-3.4, 19.58, 1.4, 6.38],
      [-5.2, 31, 11.09, 8.5],
    ],
  },
  stanford: {
    pavilion: [14, 70.5],
    prompt: [14, 68.2],
    solid: [14.8, 70.5, 2.2, 1.2],
    land: [
      [12.4, 82.61, 1.55, 9.11],
      [10.5, 97.6, 13.45, 9.91],
    ],
  },
  korea: {
    pavilion: [-31, -39.5],
    prompt: [-31, -37],
    solid: [-32.3, -39.3, 2.75, 1],
    land: [
      [-44.63, 41.9, 7.54, 1.3],
      [-58.4, 43.6, 10.5, 13.69],
    ],
  },
} as const;
/** The land as walk solids: decks, their top out of reach from the lawn. */
export const golfLandSolids = (world: WorldId) => GOLF_SITES[world].land.map((r) => [...r, 99]);
export const golfCourseFor = (world: WorldId) => (world === "korea" ? "korea" : "stanford");
/** Where the golf scene's camera looks (the sun's shadow box follows it). */
export const golfView = { x: 0, z: 0 };
