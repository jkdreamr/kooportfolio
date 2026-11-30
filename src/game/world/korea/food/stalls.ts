/**
 * Where each street-food stall sells and where its prompt is offered. The
 * three market stalls (KOREA_MARKET), the cart on the plaza (core/foodMarket)
 * and the pojangmacha tent (KoreaModernSeoul). Loaded with the food chunk.
 */
import { KOREA_MARKET } from "../../../core/koreaDistrict";
import { KOREA_SIGHTS } from "../../../core/koreaSights";
import { FOOD_CART } from "../../../core/foodMarket";

export type FoodStallId = "bunsik" | "hansik" | "sweets" | "cart" | "pocha";
export type FoodStall = {
  id: FoodStallId;
  /** Counter centre (world x, z), counter-top height and half its length. */
  x: number;
  z: number;
  top: number;
  half: number;
  /** Where the prompt is offered (in front of the counter, +z). */
  prompt: readonly [number, number];
};

const { stalls, z: marketZ } = KOREA_MARKET;
const front = marketZ + 2.2;
const pocha = KOREA_SIGHTS.pojangmacha;

export const FOOD_STALLS: readonly FoodStall[] = [
  { id: "bunsik", x: stalls[0], z: front, top: 2.1, half: 4.2, prompt: [stalls[0], front + 2.3] },
  // The middle stall's centre is the ramen pick-up (core/regionalActivities):
  // its menu prompt stands to the east, clear of "Take ramen".
  { id: "hansik", x: stalls[1], z: front, top: 2.1, half: 4.2, prompt: [stalls[1] + 3.1, front + 2.3] },
  { id: "sweets", x: stalls[2], z: front, top: 2.1, half: 4.2, prompt: [stalls[2], front + 2.3] },
  { id: "cart", x: FOOD_CART.x, z: FOOD_CART.z, top: 1.3, half: 1.1, prompt: [FOOD_CART.x, FOOD_CART.z + 1.75] },
  // The tent's counter sits at its back; the prompt is at its front corner,
  // clear of the convenience store's ramen cooker.
  { id: "pocha", x: pocha.x, z: pocha.z - 0.5, top: 1.1, half: 1.1, prompt: [pocha.x + 1.7, pocha.z + 1.8] },
];

export const FOOD_REACH = 2.1;
/** The stall whose prompt is within reach of (x, z), nearest first. */
export function foodStallAt(x: number, z: number): FoodStall | undefined {
  let best: FoodStall | undefined,
    bestD = FOOD_REACH;
  for (const s of FOOD_STALLS) {
    const d = Math.hypot(s.prompt[0] - x, s.prompt[1] - z);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}
