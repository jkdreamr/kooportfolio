/**
 * The Korea street-food market's new solids: the street cart on the plaza
 * and the vendors behind the counters (the stalls' counters are in
 * CommunityScenery; the menus, art and food card load with world/korea/food).
 * Small and always loaded.
 */
import { KOREA_MARKET } from "./koreaDistrict";

export const FOOD_CART = { x: 46.2, z: -3.2, w: 2.4, d: 1.2 } as const;
/** Where the vendors stand (x, z): behind each market counter (the middle
 * one east of the ramen) and behind the cart. */
export const FOOD_VENDORS: readonly (readonly [number, number])[] = [
  ...KOREA_MARKET.stalls.map((x, i) => [x + (i === 1 ? 0.85 : -0.85), KOREA_MARKET.z + 1.05] as const),
  [FOOD_CART.x - 0.2, FOOD_CART.z - 0.95],
];
export const FOOD_SOLIDS: readonly (readonly [number, number, number, number])[] = [
  [FOOD_CART.x, FOOD_CART.z, FOOD_CART.w / 2, FOOD_CART.d / 2],
  ...FOOD_VENDORS.map(([x, z]) => [x, z + 0.08, 0.3, 0.28] as const),
];
