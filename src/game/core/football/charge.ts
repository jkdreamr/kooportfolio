/**
 * The charged throw, as pure timing (PLAN_FB_THROW §2.1). A tap is a safe
 * lead pass. Holding charges toward the landing marker, which it reaches
 * after `sweetS(p*)` s (about half a second, a little longer for deep
 * balls): let go on it for a perfect pass; early is the same as a tap; late
 * is still on target; too late overthrows; far too late pump-fakes.
 * The rules (`throwBall`) are unchanged: this only picks the power.
 */
import { AUTO_TAP_MS } from "./constants";

export const CHARGE_BASE_S = 0.42;
export const CHARGE_DIST_S = 0.3;
/** Green: |hold − sweet| ≤ this. */
export const CHARGE_PERFECT_S = 0.07;
/** sweet + PERFECT … sweet + LATE: on target, not perfect. */
export const CHARGE_LATE_S = 0.16;
export const CHARGE_OVER_K = 1;
/** Hold ≥ sweet + this: pump fake (nothing thrown). */
export const CHARGE_PUMP_S = 0.46;

export const G_TAP = 0,
  G_EARLY = 1,
  G_PERFECT = 2,
  G_LATE = 3,
  G_OVER = 4,
  G_PUMP = 5;
export type Grade = 0 | 1 | 2 | 3 | 4 | 5;

/** Seconds of hold that reach the marker for a throw needing power `pStar`. */
export const sweetS = (pStar: number) => CHARGE_BASE_S + CHARGE_DIST_S * Math.max(0, Math.min(1, pStar));

export function gradeCharge(holdS: number, pStar: number): Grade {
  if (holdS < AUTO_TAP_MS / 1000) return G_TAP;
  const late = holdS - sweetS(pStar);
  if (late < -CHARGE_PERFECT_S) return G_EARLY;
  if (late <= CHARGE_PERFECT_S) return G_PERFECT;
  if (late <= CHARGE_LATE_S) return G_LATE;
  if (late < CHARGE_PUMP_S - 1e-9) return G_OVER;
  return G_PUMP;
}

/** The power `throwBall` gets: −1 auto (tap, early, late), p* (perfect), past p* (over), NaN (pump: no throw). */
export function chargePower(grade: Grade, holdS: number, pStar: number): number {
  if (grade === G_PERFECT) return pStar;
  if (grade === G_OVER) {
    const late = holdS - sweetS(pStar);
    return Math.min(1, pStar + 0.35, pStar + CHARGE_LATE_S + (late - CHARGE_LATE_S) * CHARGE_OVER_K);
  }
  if (grade === G_PUMP) return NaN;
  return -1;
}

/** 0…1 while the charge runs to the marker, 1 on it, > 1 past it. */
export const chargeFill = (holdS: number, pStar: number) => holdS / sweetS(pStar);
