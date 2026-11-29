/**
 * Golf on the islands (PLAN_GOLF §2.1), engine side and data only: where
 * each island's starter's pavilion stands, where its prompt is, and the
 * solid it adds. The courses themselves load in the lazy golf chunk.
 */
import type { WorldId } from "./worlds";

export const GOLF_SITES = {
  stanford: { pavilion: [14, 70.5], prompt: [14, 68.2], solid: [14, 70.5, 1.45, 0.85] },
  korea: { pavilion: [-31, -39.5], prompt: [-31, -37], solid: [-31, -39.5, 1.45, 0.85] },
} as const;
export const golfCourseFor = (world: WorldId) => (world === "korea" ? "korea" : "stanford");
/** Where the golf scene's camera looks (the sun's shadow box follows it). */
export const golfView = { x: 0, z: 0 };
