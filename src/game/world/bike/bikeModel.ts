import * as THREE from "three";

/**
 * One original low-poly bicycle at avatar scale (the avatar stands 1.25
 * tall, its hips 0.66 up when seated), in three variants. Pure data: the
 * parked racks, the river cyclists and (later) the rideable bike all draw
 * these parts, and the rider's pose reads the same `BIKE` joints so feet and
 * pedals, hands and grips, coincide by construction.
 *
 * Bike-local space: origin on the ground under the bottom bracket, +z
 * forward, +y up, the wheels in the x = 0 plane. Riding right is −x (the
 * drive side: chainring, cog, chain), left is +x (the kickstand).
 */

export type V3 = readonly [number, number, number];
export type BikeVariant = "campus" | "city" | "road";
export type BikeTier = "high" | "low";
export type BikeGeo = "box" | "cyl" | "torus";
/**
 * One instance: unit box (1 × 1 × 1), unit cylinder (radius 1, height 1,
 * along y) or unit torus (radius 1 in its xy plane, axis z). `q` is a
 * quaternion; `p` is relative to the part's group pivot (see BikeModel).
 */
export type BikePart = { geo: BikeGeo; p: V3; s: V3; q?: readonly [number, number, number, number]; c: string };

export const BIKE = {
  wheelR: 0.25,
  rearAxle: [0, 0.25, -0.34] as V3,
  frontAxle: [0, 0.25, 0.44] as V3,
  bb: [0, 0.21, 0] as V3,
  /** Seat cluster (seat tube top), post top, saddle top height. */
  seat: [0, 0.55, -0.12] as V3,
  post: [0, 0.6, -0.135] as V3,
  saddleY: 0.615,
  /** Head tube top and bottom: the steering axis runs through both. */
  headTop: [0, 0.66, 0.33] as V3,
  headBottom: [0, 0.52, 0.37] as V3,
  crank: 0.085,
  /** Pedal centres sit this far either side of the frame. */
  pedalX: 0.085,
  /** Hips ride this high (the pose's `hips(p, 0.66)`). */
  hipY: 0.66,
} as const;

/** Handlebar per variant: stem top and grip centres (x is ±). */
export const BARS: Record<BikeVariant, { stem: V3; grip: V3; sweep: number }> = {
  campus: { stem: [0, 0.76, 0.36], grip: [0.2, 0.79, 0.25], sweep: 0.1 },
  city: { stem: [0, 0.79, 0.34], grip: [0.21, 0.82, 0.22], sweep: 0.12 },
  road: { stem: [0, 0.75, 0.38], grip: [0.17, 0.75, 0.38], sweep: 0 },
};

/** Pedal centre for crank angle `b` (radians; 0 = forward, π/2 = top). */
export function pedalAt(b: number, side: 1 | -1, out = new THREE.Vector3()) {
  const a = side === 1 ? b : b + Math.PI;
  return out.set(side * BIKE.pedalX, BIKE.bb[1] + BIKE.crank * Math.sin(a), BIKE.bb[2] + BIKE.crank * Math.cos(a));
}

/**
 * Groups, each with its own pivot so movers can be posed without rebuilding:
 * - `fixed`: frame, saddle, rack, chain (bike-local);
 * - `steer`: fork, stem, bars, grips, basket (bike-local; turns about the
 *   head-tube axis by the steer angle);
 * - `front` / `rear`: a wheel, relative to its axle (spins about x; the
 *   front one is also carried by the steer);
 * - `crank`: arms and chainring, relative to the bottom bracket (turns
 *   about x);
 * - `pedals`: one part per side, relative to its pedal centre (stays level).
 */
export type BikeModel = {
  variant: BikeVariant;
  fixed: BikePart[];
  steer: BikePart[];
  front: BikePart[];
  rear: BikePart[];
  crank: BikePart[];
  pedals: [BikePart, BikePart];
};

export const BIKE_TYRE = "#23262b";
const METAL = "#c9cfbf";
const DARK = "#2c2f33";
const CHAIN = "#3a3d42";
const RACK = "#7d8286";

/** Frame colours the campus racks cycle through. */
export const CAMPUS_COLOURS = ["#9b3a2e", "#2f6f73", "#c79a3a", "#51607a", "#e8e0cc", "#3c7a52"] as const;
export const CITY_GREEN = "#3fae6a";
export const CITY_WHITE = "#f1f3ee";

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(),
  tmpB = new THREE.Vector3(),
  tmpQ = new THREE.Quaternion();
const quat = (q: THREE.Quaternion) => [q.x, q.y, q.z, q.w] as const;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mirror = (a: V3): V3 => [-a[0], a[1], a[2]];

/** A tube from a to b, `w` across (cylinder or square box). */
export function tube(a: V3, b: V3, w: number, c: string, geo: "box" | "cyl" = "box"): BikePart {
  tmpA.set(...a);
  tmpB.set(...b).sub(tmpA);
  const length = tmpB.length();
  tmpQ.setFromUnitVectors(UP, tmpB.multiplyScalar(1 / Math.max(1e-9, length)));
  const r = geo === "cyl" ? w / 2 : w;
  return { geo, p: lerp(a, b, 0.5), s: [r, length, r], q: quat(tmpQ), c };
}
const box = (p: V3, s: V3, c: string, rx = 0): BikePart => ({
  geo: "box",
  p,
  s,
  q: rx ? quat(tmpQ.setFromAxisAngle(tmpA.set(1, 0, 0), rx)) : undefined,
  c,
});
/** A disc or hub whose axis is x (across the bike). */
const across = (p: V3, r: number, w: number, c: string): BikePart => ({
  geo: "cyl",
  p,
  s: [r, w, r],
  q: quat(tmpQ.setFromAxisAngle(tmpA.set(0, 0, 1), Math.PI / 2)),
  c,
});
/** A ring in the wheel plane (torus axis turned onto x). */
const ring = (r: number, width: number, c: string): BikePart => ({
  geo: "torus",
  p: [0, 0, 0],
  s: [r, r, width],
  q: quat(tmpQ.setFromAxisAngle(tmpA.set(0, 1, 0), Math.PI / 2)),
  c,
});

function wheel(tier: BikeTier): BikePart[] {
  const parts = [ring(BIKE.wheelR, BIKE.wheelR, BIKE_TYRE)];
  if (tier === "high") parts.push(ring(0.228, 0.12, METAL));
  parts.push(across([0, 0, 0], 0.02, 0.06, METAL));
  const spokes = tier === "high" ? 4 : 2;
  for (let i = 0; i < spokes; i++) {
    const a = (i * Math.PI) / spokes + 0.2;
    parts.push(box([0, 0, 0], [0.007, 0.45, 0.007], METAL, a));
  }
  return parts;
}

/** Arc of `n` flat boxes over a wheel (mudguard), angles from +z upward. */
function guard(axle: V3, from: number, to: number, n: number, c: string): BikePart[] {
  // A slim strip hugging the tyre (outer edge 0.266): each chord's middle sits
  // this close, its ends a touch further out, so it never cuts into the tyre.
  const half = (to - from) / n / 2,
    r = (BIKE.wheelR + 0.026) / Math.cos(half),
    parts: BikePart[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = from + ((to - from) * i) / n,
      a1 = from + ((to - from) * (i + 1)) / n;
    const p0: V3 = add(axle, [0, Math.sin(a0) * r, Math.cos(a0) * r]),
      p1: V3 = add(axle, [0, Math.sin(a1) * r, Math.cos(a1) * r]);
    const t = tube(p0, p1, 0.026, c);
    t.s = [0.026, t.s[1] + 0.004, 0.005];
    parts.push(t);
  }
  return parts;
}

/**
 * The bicycle's parts. `colour` is the frame; city bikes ignore it (green
 * over white). No text, badges or liveries: a plain block of colour where a
 * head badge would be.
 */
export function bikeParts(variant: BikeVariant, tier: BikeTier, colour: string): BikeModel {
  const { rearAxle: RA, frontAxle: FA, bb: BB, seat: S, post: P, headTop: H1, headBottom: H2 } = BIKE;
  const city = variant === "city";
  const main = city ? CITY_GREEN : colour,
    lower = city ? CITY_WHITE : colour;
  const fixed: BikePart[] = [],
    steer: BikePart[] = [];
  // Frame: seat tube, head tube, top tube (step-through: a low swoop
  // instead), down tube; pairs of chain and seat stays.
  fixed.push(tube(BB, S, 0.026, main, "cyl"));
  fixed.push(tube(H1, H2, 0.032, main, "cyl"));
  if (city) fixed.push(tube(lerp(BB, S, 0.32), lerp(H1, H2, 0.55), 0.028, main, "cyl"));
  else fixed.push(tube(S, H1, 0.024, main, "cyl"));
  fixed.push(tube(BB, H2, 0.03, lower, "cyl"));
  fixed.push(across(BB, 0.022, 0.07, DARK));
  for (const x of [-0.035, 0.035]) {
    fixed.push(tube([x, BB[1], BB[2] - 0.02], [x, RA[1], RA[2]], 0.014, lower));
    fixed.push(tube([x * 0.6, S[1] - 0.02, S[2] - 0.01], [x, RA[1], RA[2]], 0.014, lower));
  }
  // The head badge: a plain block of colour, no mark.
  fixed.push(box(add(lerp(H1, H2, 0.5), [0, 0, 0.016]), [0.022, 0.05, 0.008], city ? CITY_WHITE : "#e8e0cc"));
  // Seat post and a two-piece saddle.
  fixed.push(tube(S, P, 0.02, METAL, "cyl"));
  fixed.push(box([0, BIKE.saddleY - 0.0125, P[2] - 0.03], [0.11, 0.025, 0.12], DARK));
  fixed.push(box([0, BIKE.saddleY - 0.014, P[2] + 0.07], [0.05, 0.022, 0.1], DARK, -0.06));
  // Drive side (−x): cog and chain (high tier); the chainring turns with the
  // cranks.
  if (tier === "high") {
    fixed.push(across([-0.04, RA[1], RA[2]], 0.024, 0.006, METAL));
    for (const side of [1, -1])
      fixed.push(tube([-0.04, BB[1] + side * 0.055, BB[2]], [-0.04, RA[1] + side * 0.024, RA[2]], 0.007, CHAIN));
  }
  if (variant === "campus") {
    // Rear rack: a platform over the rear wheel on two struts.
    const top = 0.53;
    fixed.push(box([0, top, RA[2] - 0.04], [0.085, 0.01, 0.3], RACK));
    if (tier === "high")
      for (const x of [-0.045, 0.045]) {
        fixed.push(tube([x, top, RA[2] - 0.15], [x, RA[1], RA[2]], 0.01, RACK));
        fixed.push(tube([x, top, RA[2] + 0.1], [x * 0.6, S[1] - 0.03, S[2] - 0.03], 0.01, RACK));
      }
  }
  if (city) {
    fixed.push(...guard(RA, 0.35, 2.75, 3, CITY_WHITE));
    // A rear light block and a chain guard.
    fixed.push(box([0, RA[1] + 0.2, RA[2] - 0.2], [0.04, 0.03, 0.02], "#c9483b"));
    fixed.push(box([-0.05, BB[1] + 0.01, BB[2] - 0.17], [0.012, 0.09, 0.36], CITY_WHITE));
  }
  // Steering assembly: fork blades, stem, bar and grips.
  const bars = BARS[variant];
  for (const x of [-0.03, 0.03]) steer.push(tube([x * 0.7, H2[1], H2[2]], [x, FA[1], FA[2]], 0.016, city ? CITY_GREEN : main));
  steer.push(tube(H1, bars.stem, 0.022, METAL, "cyl"));
  const [gx, gy, gz] = bars.grip;
  if (bars.sweep) {
    const inner: V3 = [0.12, bars.stem[1], bars.stem[2]];
    steer.push(tube(mirror(inner), inner, 0.018, METAL, "cyl"));
    for (const s of [1, -1]) steer.push(tube([s * inner[0], inner[1], inner[2]], [s * (gx - 0.04), gy, gz + 0.012], 0.018, METAL, "cyl"));
  } else steer.push(tube([-gx + 0.04, gy, gz], [gx - 0.04, gy, gz], 0.018, METAL, "cyl"));
  for (const s of [1, -1]) steer.push(tube([s * (gx - 0.05), gy, gz], [s * (gx + 0.03), gy, gz], 0.026, DARK, "cyl"));
  if (city) {
    steer.push(...guard(FA, 0.45, 2.3, tier === "high" ? 3 : 2, CITY_WHITE));
    // Front basket on the head tube, and the dock tab on the fork crown.
    const b: V3 = [0, 0.7, 0.52];
    steer.push(box(b, [0.26, 0.012, 0.2], CITY_GREEN));
    if (tier === "high") {
      for (const s of [1, -1]) steer.push(box(add(b, [s * 0.125, 0.06, 0]), [0.012, 0.12, 0.2], CITY_GREEN));
      steer.push(box(add(b, [0, 0.06, 0.095]), [0.26, 0.12, 0.012], CITY_GREEN));
      steer.push(box(add(b, [0, 0.06, -0.095]), [0.26, 0.12, 0.012], CITY_GREEN));
    }
    steer.push(tube(add(b, [0, -0.005, -0.1]), lerp(H1, H2, 0.3), 0.016, METAL));
    steer.push(box(add(H2, [0.05, -0.02, 0.02]), [0.07, 0.06, 0.05], CITY_WHITE));
    steer.push(box(add(H1, [0, -0.03, 0.04]), [0.045, 0.03, 0.03], "#f6efe0"));
  }
  // Cranks (relative to the BB at angle 0 = pointing forward), chainring.
  const crank: BikePart[] = [across([-0.04, 0, 0], 0.055, 0.008, METAL)];
  for (const s of [1, -1]) crank.push(tube([s * 0.05, 0, 0], [s * 0.05, 0, s * BIKE.crank], 0.014, METAL));
  const pedal = (): BikePart => box([0, 0, 0], [0.07, 0.015, 0.045], DARK);
  return {
    variant,
    fixed,
    steer,
    front: wheel(tier),
    rear: wheel(tier),
    crank,
    pedals: [pedal(), pedal()],
  };
}

/** Parked bikes lean onto a kickstand on the left (+x). */
export const KICKSTAND: BikePart = tube([0.05, 0.2, -0.08], [0.13, 0.005, -0.2], 0.014, DARK);

/** Every part of a model with its group pivot applied (rest pose). */
export function restParts(model: BikeModel): BikePart[] {
  const at = (parts: BikePart[], pivot: V3) => parts.map((part) => ({ ...part, p: add(part.p, pivot) }));
  const right = pedalAt(0, 1),
    left = pedalAt(0, -1);
  return [
    ...model.fixed,
    ...model.steer,
    ...at(model.front, BIKE.frontAxle),
    ...at(model.rear, BIKE.rearAxle),
    ...at(model.crank, BIKE.bb),
    ...at([model.pedals[0]], [right.x, right.y, right.z]),
    ...at([model.pedals[1]], [left.x, left.y, left.z]),
  ];
}
