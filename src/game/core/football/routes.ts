/**
 * Route stems as yard polylines from the receiver's alignment: x is toward
 * the middle of the field (mirrored by side), y is up-field. `routePos` is
 * a pure function of time: ROUTE_SPEED along the stem, CORNER_DROP slower
 * for CORNER_SLOW s after each break, then a slow settle along the last leg.
 */
import { CORNER_DROP, CORNER_SLOW, ROUTE_SPEED, SETTLE_SPEED } from "./constants";

export const ROUTE_NAMES = ["flat", "slant", "out", "in", "curl", "drag", "corner", "post", "go", "wheel"] as const;
export type RouteName = (typeof ROUTE_NAMES)[number];
export const R = Object.fromEntries(ROUTE_NAMES.map((n, i) => [n, i])) as Record<RouteName, number>;

const STEMS: readonly (readonly number[])[] = [
  /* flat   */ [0, 0, -2.5, 1.5, -10, 3],
  /* slant  */ [0, 0, 0, 2, 9, 10],
  /* out    */ [0, 0, 0, 7, -9, 7],
  /* in     */ [0, 0, 0, 9, 13, 9],
  /* curl   */ [0, 0, 0, 11, 1, 9],
  /* drag   */ [0, 0, 0, 1.5, 16, 3.5],
  /* corner */ [0, 0, 0, 10, -8, 19],
  /* post   */ [0, 0, 0, 10, 7, 21],
  /* go     */ [0, 0, 0, 48],
  /* wheel  */ [0, 0, -4, 1, -6, 4, -6, 34],
];

type Leg = { t0: number; dur: number; x0: number; y0: number; ux: number; uy: number; len: number; slow: boolean };
const LEGS: Leg[][] = STEMS.map((p) => {
  const legs: Leg[] = [];
  let t = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i],
      dy = p[i + 3] - p[i + 1];
    const len = Math.hypot(dx, dy);
    const slow = i > 0;
    const vs = ROUTE_SPEED * (1 - CORNER_DROP);
    const slowLen = slow ? Math.min(len, vs * CORNER_SLOW) : 0;
    const dur = slow ? Math.min(CORNER_SLOW, len / vs) + Math.max(0, len - slowLen) / ROUTE_SPEED : len / ROUTE_SPEED;
    legs.push({ t0: t, dur, x0: p[i], y0: p[i + 1], ux: dx / len, uy: dy / len, len, slow });
    t += dur;
  }
  return legs;
});

/** Time a route reaches its last point (s). */
export const routeEnd = (route: number) => {
  const l = LEGS[route][LEGS[route].length - 1];
  return l.t0 + l.dur;
};
/** Break times (s): the start of every leg after the first. */
export function routeBreaks(route: number): number[] {
  return LEGS[route].slice(1).map((l) => l.t0);
}

/** Output of routePos: offset from alignment, in field yards (x already mirrored). */
export const routeOut = new Float64Array(2);

/** Offset from alignment of `route` run toward `side` (+1 = +x is inside) at `t` s. */
export function routePos(route: number, side: number, t: number): Float64Array {
  const legs = LEGS[route];
  if (t <= 0) {
    routeOut[0] = routeOut[1] = 0;
    return routeOut;
  }
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i];
    const tau = t - l.t0;
    if (tau > l.dur && i < legs.length - 1) continue;
    let s: number;
    if (tau > l.dur) s = l.len + (tau - l.dur) * SETTLE_SPEED;
    else if (l.slow) {
      const vs = ROUTE_SPEED * (1 - CORNER_DROP);
      s = tau < CORNER_SLOW ? vs * tau : vs * CORNER_SLOW + ROUTE_SPEED * (tau - CORNER_SLOW);
    } else s = ROUTE_SPEED * tau;
    routeOut[0] = (l.x0 + l.ux * s) * side;
    routeOut[1] = l.y0 + l.uy * s;
    return routeOut;
  }
  routeOut[0] = routeOut[1] = 0;
  return routeOut;
}
