/**
 * The Silver River cruise as one film: a single camera rail over the route,
 * the pacing of the trip, the hour the sky drifts through and how far the
 * village's sound falls away. Pure functions of the cruise's own clock (core/hanRiver.ts has
 * the route and timetable); world/korea/HanRiverLife.tsx applies them.
 * Lives in the ride's lazy chunk only: nothing here is engine code.
 */
import { CRUISE_SECONDS, cruisePoint, type Placed } from "./hanRiver";

const DEG = Math.PI / 180;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
const wrap = (a: number) => a - 360 * Math.round(a / 360);

/** Monotone cubic (Fritsch-Carlson) through `ys` at `xs`: tangents per key. */
function tangents(xs: readonly number[], ys: readonly number[]) {
  const n = xs.length,
    d: number[] = [],
    m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i],
      b = m[i + 1] / d[i],
      h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return m;
}
type Curve = { xs: readonly number[]; ys: readonly number[]; ms: number[] };
const curve = (xs: readonly number[], ys: readonly number[]): Curve => ({ xs, ys, ms: tangents(xs, ys) });
function at(c: Curve, x: number) {
  const { xs, ys, ms } = c,
    n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i],
    t = (x - xs[i]) / h,
    t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * ms[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * ms[i + 1]
  );
}

// --- Pacing ----------------------------------------------------------------
/** Nominal seconds into the cruise at path fraction `s` (cruiseProgress's
 * steady middle; the eased ends barely matter for pacing). */
const nominal = (s: number) => (0.06 + 0.88 * s) * CRUISE_SECONDS;
/** Speed factor by path fraction: slower where there is something to see. */
const PACE_KEYS: readonly (readonly [number, number])[] = [
  [0, 0.9], // the gate
  [0.085, 0.9],
  [0.12, 1.25], // lip to city
  [0.2, 1.25],
  [0.235, 1], // under the bridges
  [0.49, 1],
  [0.53, 0.68], // the lantern field
  [0.725, 0.68],
  [0.755, 0.85], // the magpie arch ahead
  [0.79, 0.85],
  [0.8, 0.7], // under the crown
  [0.825, 0.7],
  [0.86, 1.25], // home run
  [1, 1.25],
];
const paceCurve = curve(
  PACE_KEYS.map((k) => nominal(k[0])),
  PACE_KEYS.map((k) => k[1]),
);
/** Real seconds -> warped (nominal) seconds, tabulated with slopes. */
const PACE_N = 920;
const paceTable = (() => {
  // Integrate real time over nominal time: dt_real = dn / w(n).
  const steps = 9200,
    real = new Float64Array(steps + 1);
  for (let i = 1; i <= steps; i++) {
    const n0 = ((i - 1) * CRUISE_SECONDS) / steps,
      n1 = (i * CRUISE_SECONDS) / steps,
      w = at(paceCurve, (n0 + n1) / 2);
    real[i] = real[i - 1] + (n1 - n0) / w;
  }
  const scale = CRUISE_SECONDS / real[steps];
  // Invert: nominal second at each real second, and its slope.
  const table = new Float64Array(PACE_N + 1),
    slope = new Float64Array(PACE_N + 1);
  let j = 0;
  for (let i = 0; i <= PACE_N; i++) {
    const r = (i * CRUISE_SECONDS) / PACE_N;
    while (j < steps && real[j + 1] * scale < r) j++;
    const a = real[j] * scale,
      b = real[Math.min(steps, j + 1)] * scale,
      k = b > a ? (r - a) / (b - a) : 0;
    const n = ((j + k) * CRUISE_SECONDS) / steps;
    table[i] = n;
    slope[i] = at(paceCurve, n) / scale;
  }
  table[0] = 0;
  table[PACE_N] = CRUISE_SECONDS;
  return { table, slope };
})();
/** Warped seconds for real second `u` of the cruise: monotone, C1, exact at
 * both ends (cruisePace(0) = 0, cruisePace(CRUISE_SECONDS) = CRUISE_SECONDS). */
export function cruisePace(u: number) {
  if (u <= 0) return 0;
  if (u >= CRUISE_SECONDS) return CRUISE_SECONDS;
  const f = (u / CRUISE_SECONDS) * PACE_N,
    i = Math.min(PACE_N - 1, Math.floor(f)),
    t = f - i,
    h = CRUISE_SECONDS / PACE_N;
  const { table, slope } = paceTable,
    t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * table[i] +
    (t3 - 2 * t2 + t) * h * slope[i] +
    (-2 * t3 + 3 * t2) * table[i + 1] +
    (t3 - t2) * h * slope[i + 1]
  );
}

// --- The camera rail ---------------------------------------------------------
/** A shot from the ferry: azimuth and elevation (degrees) of the camera's
 * direction, framed width, look-point raise (m above the deck) and lift (m
 * toward the camera), and `rel`: 1 measures the azimuth from the ferry's
 * heading as it turns (a chase), 0 from its heading eased over a long
 * stretch (a vista that barely turns). */
export type Shot = { az: number; el: number; span: number; raise: number; lift: number; rel: number };
/** The village camera's own angle, close in (the handover at both ends). */
export const HOME_SHOT: Readonly<Shot> = { az: Math.atan2(70, 95) / DEG, el: Math.atan2(85, Math.hypot(70, 95)) / DEG, span: 15, raise: 0, lift: 1.5, rel: 0 };
/** Reduced motion: one steady chase. */
export const STEADY_SHOT: Readonly<Shot> = { az: 200, el: 30, span: 22, raise: 1.5, lift: 0, rel: 1 };

/** The ferry's heading by path fraction, unwrapped (degrees), lightly
 * smoothed (chase) and heavily smoothed (vista). */
const HEAD_N = 1000;
const heading = (() => {
  const raw = new Float64Array(HEAD_N + 1),
    p: Placed = { x: 0, z: 0, heading: 0 };
  for (let i = 0; i <= HEAD_N; i++) {
    cruisePoint(i / HEAD_N, p);
    const h = p.heading / DEG;
    raw[i] = i ? raw[i - 1] + wrap(h - raw[i - 1]) : h;
  }
  const blur = (src: Float64Array, r: number) => {
    // Repeated box blur ~ gaussian; ends held.
    let a = src;
    for (let pass = 0; pass < 3; pass++) {
      const b = new Float64Array(HEAD_N + 1);
      for (let i = 0; i <= HEAD_N; i++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += a[Math.max(0, Math.min(HEAD_N, i + k))];
        b[i] = sum / (2 * r + 1);
      }
      a = b;
    }
    return a;
  };
  return { fine: blur(raw, 14), vista: blur(raw, 90) };
})();
const sample = (table: Float64Array, s: number) => {
  const f = clamp01(s) * HEAD_N,
    i = Math.min(HEAD_N - 1, Math.floor(f)),
    k = f - i;
  return table[i] + (table[i + 1] - table[i]) * k;
};
/** Keys over the path fraction (see PLAN: one rail, orbiting the short way). */
const KEYS: readonly (readonly [s: number, az: number, rel: number, el: number, span: number, raise: number])[] = [
  [0, 205, 1, 24, 13, 1.2], // astern quarter, close: the gate ahead
  [0.07, 200, 1, 28, 15.5, 1.6], // rising as the leaves lift
  [0.13, 190, 1, 30, 21, 3], // out over the lip, the falls either side
  [0.22, 235, 0.6, 26, 31, 4.5], // to the outer beam: island astern, skyline beyond the hull
  [0.36, 255, 0.15, 24, 38, 5.5], // wide from outside the loop: bridges, Yeouido behind
  [0.5, 150, 0.85, 36, 24, 2.4], // closing in for the lanterns
  [0.62, 172, 1, 44, 16, 0.8], // close and high over the hull
  [0.74, 185, 1, 18, 24, 2.4], // astern and low: the magpie arch ahead
  [0.83, 180, 1, 15, 22, 2.2], // under the crown
  [0.92, 175, 0.6, 26, 21, 3], // astern, wide: the lit island ahead, fireworks
  [1, 0, 0, HOME_SHOT.el, HOME_SHOT.span, HOME_SHOT.raise],
];
const rails = (() => {
  const xs = KEYS.map((k) => k[0]),
    rel = KEYS.map((k) => k[2]);
  // The last key is the village angle in the world: express it relative to
  // the eased heading there, on the same turn as the key before it.
  const az = KEYS.map((k) => k[1]);
  const n = KEYS.length - 1;
  const prev = az[n - 1] + rel[n - 1] * sample(heading.fine, xs[n - 1]) + (1 - rel[n - 1]) * sample(heading.vista, xs[n - 1]);
  az[n] = HOME_SHOT.az + 360 * Math.round((prev - HOME_SHOT.az) / 360) - sample(heading.vista, 1);
  return {
    az: curve(xs, az),
    rel: curve(xs, rel),
    el: curve(xs, KEYS.map((k) => k[3])),
    span: curve(xs, KEYS.map((k) => Math.log(k[4]))),
    raise: curve(xs, KEYS.map((k) => k[5])),
    lift: curve(xs, KEYS.map((_, i) => (i === n ? HOME_SHOT.lift : 0))),
  };
})();
/** The world azimuth the camera's heading term contributes at `s`. */
function headingAt(s: number, rel: number) {
  return rel * sample(heading.fine, s) + (1 - rel) * sample(heading.vista, s);
}
/** The shot at path fraction `s`; `az` comes out in world degrees (rel 0). */
export function cruiseShot(s: number, out: Shot): Shot {
  const rel = clamp01(at(rails.rel, s));
  out.az = at(rails.az, s) + headingAt(s, rel);
  out.rel = 0;
  out.el = at(rails.el, s);
  out.span = Math.exp(at(rails.span, s));
  out.raise = at(rails.raise, s);
  out.lift = at(rails.lift, s);
  return out;
}
/** Reduced motion: the steady chase at `s`, world degrees. */
export function steadyShot(s: number, out: Shot): Shot {
  Object.assign(out, STEADY_SHOT);
  out.az = STEADY_SHOT.az + sample(heading.fine, s);
  out.rel = 0;
  return out;
}
/** Blend two world-azimuth shots (`a` toward `b` by k), the short way round. */
export function mixShot(a: Shot, b: Readonly<Shot>, k: number, out: Shot = a): Shot {
  out.az = a.az + wrap(b.az - a.az) * k;
  out.el = a.el + (b.el - a.el) * k;
  out.span = Math.exp(Math.log(a.span) + (Math.log(b.span) - Math.log(a.span)) * k);
  out.raise = a.raise + (b.raise - a.raise) * k;
  out.lift = a.lift + (b.lift - a.lift) * k;
  out.rel = 0;
  return out;
}
/** Unit direction from subject to camera for a world-azimuth shot. */
export function shotDirection(shot: Readonly<Shot>, out: { x: number; y: number; z: number }) {
  const a = shot.az * DEG,
    e = shot.el * DEG;
  out.x = Math.sin(a) * Math.cos(e);
  out.y = Math.sin(e);
  out.z = Math.cos(a) * Math.cos(e);
  return out;
}
// --- The hour ----------------------------------------------------------------
/** The hour the sky shows at film time `k` from the hour it left at: `k`
 * runs -1 (casting off at the pier) to 0 (the gate) on the eastbound leg,
 * then the path fraction. Golden at the gate, blue at the lip, night by
 * 0.2, held to the pier; the short way round the clock; a night already
 * falling stays put. */
export const FILM_NIGHT = 21;
const HOUR_KEYS = curve([-1, 0, 0.09, 0.2], [0, 0.62, 0.86, 1]);
export function filmHour(k: number, from: number) {
  const f = ((from % 24) + 24) % 24;
  if (f >= 20.5 || f < 4.5) return f;
  const d = wrap(FILM_NIGHT - f);
  return (((f + d * clamp01(at(HOUR_KEYS, Math.min(0.2, k)))) % 24) + 24) % 24;
}
/** Easing the sky back to the real hour after stepping off (seconds). */
export const HAND_BACK = 7;
export function handBackHour(t: number, night: number, real: number) {
  const d = wrap(real - night);
  return (((night + d * smooth(t / HAND_BACK)) % 24) + 24) % 24;
}

// --- Sound -------------------------------------------------------------------
/** The village bed's duck (dB) at film time `k` (as filmHour): down 8 dB
 * aboard, to silence past the lip, back up at the gate on the way home. */
export function villageDuck(k: number) {
  return -8 - 32 * smooth((k - 0.06) / 0.08) * (1 - smooth((k - 0.9) / 0.06));
}
