/**
 * Han River spots the always-loaded code needs (the picnickers' seats, the
 * ramen side activity). The rest of the river's life is core/hanRiver.ts,
 * loaded with its view.
 */
import { KOREA_SIGHTS } from "./koreaSights";

// --- Picnic mats ----------------------------------------------------------
/** Mats on the south-bank lawn facing the river (x, z, colour). */
export const PICNIC_MATS = [
  { x: 3, z: 47.3, c: "#3f78b5", c2: "#e9edf0" },
  { x: 22, z: 47.4, c: "#d9a13b", c2: "#f4ead3" },
  { x: 41, z: 47.3, c: "#4e9b74", c2: "#eef2e6" },
] as const;
/** Low folding stools: the seated picnickers' seats (seat top height, a
 * stool's height above the mats so a sitter never sits on nothing). */
export const PICNIC_SEAT_Y = 0.45;
export const PICNIC_SEATS = PICNIC_MATS.map(({ x, z }) => [x - 0.6, z + 0.35] as const);

/** A Han River-style instant ramen cooker beside the convenience store. */
const store = KOREA_SIGHTS.store;
export const RAMEN_COOKER = [store.x + store.width / 2 + 0.75, store.z + 0.5] as const;
export const RAMEN_COOKER_SPOT = [RAMEN_COOKER[0], RAMEN_COOKER[1] + 1.6] as const;
