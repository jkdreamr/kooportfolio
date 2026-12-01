/**
 * Each island's signature hole, as plain numbers and height maths (no
 * Three.js): a par 3 out to a promontory. The tee, the starter's hut and a
 * practice green stand on the island's lawn at the cliff; a neck of the
 * island's own rock carries a path out past the coast (over the railway at
 * grade, where there is one) to a headland with the green on a rise, bunkers
 * cut into its flanks, a pond that spills off the rim and trees on mounds.
 *
 * The ground is sculpted: `fieldAt` gives the height and the kind of turf at
 * any point of a field, and the drawn mesh (world/golfHoleArt.ts), the walk
 * floor (`golfFloorAt`, installed in core/walkFloors) and the tests all read
 * it, so the walker climbs what is drawn.
 *
 * A field has its own frame: `b` runs out from the island, `a` across (the
 * overview camera sees the +a side). Heights are lifts over the lawn.
 */
export type V2 = readonly [number, number];
/** A soft lobed outline: centre, radii, turn (radians) and a shape seed. */
export type Blob = readonly [x: number, z: number, rx: number, rz: number, turn: number, seed: number];
export type GolfWorld = "home" | "stanford" | "korea";
export type FieldTree = readonly [a: number, b: number, species: "oak" | "pine" | "redwood" | "palm", size: number];
export type Zone = "rough" | "rim" | "fringe" | "collar" | "green" | "sand" | "water" | "bank" | "path";

export type Field = {
  at: V2;
  /** Unit vector of the frame's b axis in world (x, z). */
  b: V2;
  /** Outline in the frame, about its origin. */
  ra: number;
  rb: number;
  seed: number;
  /** Lift of the field's own ground over the lawn. */
  top: number;
  /** "cliff": a headland, its edge a rim. "lawn": melts into the lawn. */
  edge: "cliff" | "lawn";
  green: Blob;
  /** Height of the green's plateau over the field's ground. */
  rise: number;
  pin: V2;
  traps: readonly Blob[];
  /** Sand floor, over the field's ground (below grade on a headland). */
  sand: number;
  pond?: Blob;
  /** Extra mounds [a, b, height, spread]; every tree stands on one. */
  mounds: readonly (readonly [number, number, number, number])[];
  trees: readonly FieldTree[];
  /** The neck back to the island: its centre line (a), where it leaves the
   * lawn (b, negative), and its half width. */
  neck?: { a: number; from: number; half: number };
};

export type GolfHole = {
  /** Tee box centre, on the island's lawn at the cliff. */
  tee: V2;
  isle: Field & { depth: number };
  /** The practice green beside the starter's hut (core/golfSites.ts). */
  corner?: Field & {
    /** Cart path, as spline control points. */
    path?: readonly V2[];
    cart: readonly [x: number, z: number, yaw: number];
    bag: V2;
  };
};

export const GOLF_HOLES: Record<GolfWorld, GolfHole> = {
  // South lawn, out over the viaduct to a sandstone mesa.
  stanford: {
    tee: [8.2, 73.1],
    isle: {
      at: [10.5, 97.6],
      b: [0, 1],
      ra: 11.4,
      rb: 8.4,
      seed: 3,
      top: 0.8,
      depth: 9.5,
      edge: "cliff",
      green: [-0.6, 0.6, 5.5, 3.6, 0.12, 4],
      rise: 0.6,
      pin: [1.9, 0.9],
      traps: [
        [-5.6, -3.2, 2.1, 1.1, 0.5, 7],
        [6.2, -2.6, 1.7, 1.05, -0.55, 9],
        [-3.2, 5.3, 2.0, 0.9, -0.2, 11],
      ],
      sand: -0.3,
      pond: [7.4, 3.6, 1.9, 1.35, 0.5, 6],
      mounds: [[3.4, -5.6, 0.5, 1.7]],
      trees: [
        [-8.9, 0.6, "palm", 0.95],
        [-7.6, 3.7, "palm", 0.75],
        [-8.2, -2.4, "oak", 0.5],
        [9.3, -0.9, "palm", 0.6],
      ],
      neck: { a: 1.9, from: -24.4, half: 1.55 },
    },
    corner: {
      at: [24.6, 71.35],
      b: [0, 1],
      ra: 6.3,
      rb: 2.45,
      seed: 2,
      top: 0,
      edge: "lawn",
      green: [0.9, -0.1, 3.6, 1.6, 0.04, 1],
      rise: 0.42,
      pin: [2.3, -0.1],
      traps: [[-4.1, 0.9, 1.3, 0.75, 0.2, 5]],
      sand: 0.05,
      mounds: [[-5, -0.9, 0.5, 1.2]],
      trees: [],
      path: [
        [12.4, 73.5],
        [13.6, 72.9],
        [15.2, 72.6],
        [17.4, 72.5],
        [18.6, 71.9],
      ],
      cart: [16.35, 70.5, Math.PI],
      bag: [15.55, 71.4],
    },
  },
  // From the lotus-pond garden in the south-west, out to a granite spire.
  korea: {
    tee: [-35.9, 44.4],
    isle: {
      at: [-58.4, 43.6],
      b: [-1, 0],
      ra: 11.6,
      rb: 8.9,
      seed: 5,
      top: 0.45,
      depth: 21,
      edge: "cliff",
      green: [0.9, 0.7, 6, 3.9, -0.1, 8],
      rise: 0.6,
      pin: [-1.7, 1.2],
      traps: [
        [6.3, -3.4, 2.2, 1.15, -0.5, 7],
        [-6.4, -3.1, 1.9, 1.1, 0.6, 9],
        [3.6, 5.9, 2.2, 0.95, 0.2, 11],
      ],
      sand: -0.3,
      pond: [8.2, 3.3, 2, 1.45, 0.6, 6],
      mounds: [[2.6, -6.2, 0.5, 1.8]],
      trees: [
        [-9.8, 1.2, "pine", 0.95],
        [-8.1, 4.7, "pine", 0.7],
        [-8.9, -2.3, "oak", 0.55],
        [-4.5, 6.9, "pine", 0.55],
      ],
      neck: { a: -1.7, from: -21.6, half: 1.3 },
    },
    // The starter's hut keeps its terrace north of Namsan.
    corner: {
      at: [-33.3, -35.6],
      b: [0, 1],
      ra: 3.3,
      rb: 2.2,
      seed: 4,
      top: 0,
      edge: "lawn",
      green: [-0.5, -0.3, 2, 1.2, 0, 3],
      rise: 0.4,
      pin: [-1.1, -0.4],
      traps: [[2, 1.1, 0.8, 0.5, 0.3, 5]],
      sand: 0.05,
      mounds: [[2.5, -1.1, 0.4, 0.9]],
      trees: [],
      cart: [-34.3, -38.9, -Math.PI / 2],
      bag: [-32.85, -39.7],
    },
  },
  // The south lawn's edge, out over the trestle to an earthen bowl.
  home: {
    tee: [-7.6, 12.6],
    isle: {
      at: [-5.2, 31],
      b: [0, 1],
      ra: 9.4,
      rb: 7.2,
      seed: 8,
      top: 0.8,
      depth: 11,
      edge: "cliff",
      green: [-0.5, 0.5, 4.8, 3.1, 0.1, 4],
      rise: 0.55,
      pin: [1.6, 0.7],
      traps: [
        [-4.9, -2.8, 1.8, 0.95, 0.5, 7],
        [5.3, -2.3, 1.5, 0.9, -0.55, 9],
        [-2.8, 4.6, 1.8, 0.8, -0.2, 11],
      ],
      sand: -0.3,
      pond: [6.2, 3.1, 1.7, 1.25, 0.5, 6],
      mounds: [[2.8, -4.8, 0.45, 1.5]],
      trees: [
        [-7.6, 0.6, "oak", 0.62],
        [-6.5, 3.4, "oak", 0.45],
        [7.9, -0.8, "pine", 0.45],
      ],
      neck: { a: 1.8, from: -18.1, half: 1.4 },
    },
  },
};

const smooth = (lo: number, hi: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
/** Radius factor of a blob's outline at angle `t`: two slow lobes. */
export const blobScale = (t: number, seed: number) => 1 + 0.11 * Math.sin(2 * t + seed * 1.7) + 0.06 * Math.sin(3 * t + seed * 2.9);
/** Radial coordinate of a point in a blob: 0 at its centre, 1 on its edge. */
export function blobRho([bx, bz, rx, rz, turn, seed]: Blob, x: number, z: number) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  const u = (x - bx) * c + (z - bz) * s,
    v = -(x - bx) * s + (z - bz) * c;
  const k = blobScale(Math.atan2(v / rz, u / rx), seed);
  return Math.hypot(u / (rx * k), v / (rz * k));
}
/** Outline of a blob scaled by `k`, counter-clockwise, `n` points. */
export function blobLoop([x, z, rx, rz, turn, seed]: Blob, k = 1, n = 40): [number, number][] {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const f = blobScale(t, seed) * k;
    const u = Math.cos(t) * rx * f,
      v = Math.sin(t) * rz * f;
    return [x + u * c - v * s, z + u * s + v * c];
  });
}

/** Frame to world and back. */
export const toWorld = (f: Field, a: number, b: number): [number, number] => [f.at[0] + f.b[1] * a + f.b[0] * b, f.at[1] - f.b[0] * a + f.b[1] * b];
export const toField = (f: Field, x: number, z: number): [number, number] => [(x - f.at[0]) * f.b[1] - (z - f.at[1]) * f.b[0], (x - f.at[0]) * f.b[0] + (z - f.at[1]) * f.b[1]];
export const fieldOutline = (f: Field): Blob => [0, 0, f.ra, f.rb, 0, f.seed];

/** Width of the neck's ramp up from the lawn, and of the walker's margin. */
const RAMP = 4.5;
export const WATER = -0.2;

/**
 * The ground at a frame point: its lift over the lawn and its turf, or null
 * off the field. `rho` is the radial coordinate in the outline (over 1: on
 * the neck).
 */
export function fieldAt(f: Field, a: number, b: number): { h: number; zone: Zone; rho: number } | null {
  const rho = blobRho(fieldOutline(f), a, b);
  const n = f.neck;
  const onNeck = !!n && b < 0 && b >= n.from && Math.abs(a - n.a) <= n.half;
  if (rho > 1 && !onNeck) return null;
  if (rho > 1 && n) {
    // The neck: a ramp up from the lawn, a touch crowned, a path down it.
    const across = (a - n.a) / n.half;
    const h = f.top * smooth(n.from + 0.6, n.from + 0.6 + RAMP, b) - 0.07 * across * across;
    return { h, zone: Math.abs(a - n.a) < 0.62 ? "path" : "rough", rho };
  }
  // Rolling ground: a mound under every tree, a slow swell, a soft rim.
  let h = 0.1 * Math.sin(a * 0.55 + f.seed) * Math.cos(b * 0.6 + f.seed * 2);
  for (const [ma, mb, mh, ms] of f.mounds) h += mh * Math.exp(-((a - ma) ** 2 + (b - mb) ** 2) / (ms * ms));
  for (const [ta, tb, , size] of f.trees) h += (0.35 + 0.4 * size) * Math.exp(-((a - ta) ** 2 + (b - tb) ** 2) / 2.9);
  let zone: Zone = "rough";
  // The green: a plateau with a collar slope and a gentle dome.
  const g = blobRho(f.green, a, b);
  const up = 1 - smooth(1, 1.42, g);
  h = h * (1 - up) + (f.rise + 0.13 * (1 - Math.min(1, g) ** 2)) * up;
  if (g < 1) zone = "green";
  else if (g < 1.09) zone = "collar";
  else if (g < 1.24) zone = "fringe";
  // Bunkers: a lip, a steep face, a sand floor.
  for (const trap of f.traps) {
    const t = blobRho(trap, a, b);
    h += 0.17 * Math.exp(-(((t - 1.22) / 0.16) ** 2));
    const cut = smooth(1.12, 0.55, t);
    h = h * (1 - cut) + (f.sand + 0.05 * t * t) * cut;
    if (t < 0.98) zone = "sand";
  }
  if (f.pond) {
    const p = blobRho(f.pond, a, b);
    const cut = smooth(1.15, 0.7, p);
    h = h * (1 - cut) + (WATER - 0.25) * cut;
    // The spill: a channel from the pond straight out to the rim.
    const d = Math.hypot(f.pond[0], f.pond[1]);
    const along = ((a - f.pond[0]) * f.pond[0] + (b - f.pond[1]) * f.pond[1]) / d,
      off = Math.abs((a - f.pond[0]) * f.pond[1] - (b - f.pond[1]) * f.pond[0]) / d;
    if (along > 0) {
      const run = smooth(0.85, 0.4, off);
      h = h * (1 - run) + (WATER - 0.12) * run;
    }
    if (h < WATER && (p < 1.3 || (along > 0 && off < 0.9))) {
      h = WATER;
      zone = "water";
    } else if (p < 1.14) zone = "bank";
  }
  if (f.edge === "lawn") h *= 1 - smooth(0.78, 1, rho);
  else {
    h -= 0.28 * smooth(0.84, 1, rho) ** 2;
    if (rho > 0.86 && zone === "rough") zone = "rim";
    // The path runs on from the neck to the green's fringe.
    if (n && zone === "rough" && Math.abs(a - n.a) < 0.62 && b < 0) zone = "path";
  }
  return { h: f.top + h, zone, rho };
}

/** The spill: from the pond straight out to the rim. */
export function spillOf(f: Field) {
  const [pa, pb] = f.pond!;
  const d = Math.hypot(pa, pb);
  const dir: V2 = [pa / d, pb / d];
  let reach = 0;
  for (let t = 0; t < 12; t += 0.05) if (blobRho(fieldOutline(f), pa + dir[0] * t, pb + dir[1] * t) <= 1) reach = t;
  return { dir, reach };
}

/** Half extents of the tee box (across, along) and its height. */
export const TEE = { half: [1.25, 1.05], top: 0.32, step: 0.16 } as const;

/**
 * The walk floor of a world's hole (a lift over the lawn): the tee box and
 * its step, the practice green's rise, the neck and the headland. NaN where
 * its land stops (the cliff, the pond, a trunk); undefined elsewhere.
 */
export function golfLiftAt(world: GolfWorld, x: number, z: number): number | undefined {
  const { tee, isle, corner } = GOLF_HOLES[world];
  const [ta, tb] = toField({ ...isle, at: tee }, x, z);
  if (Math.abs(ta) <= TEE.half[0] && Math.abs(tb) <= TEE.half[1]) return TEE.top;
  if (Math.abs(ta) <= TEE.half[0] && tb < 0 && tb >= -TEE.half[1] - 0.5) return TEE.step;
  const [a, b] = toField(isle, x, z);
  const n = isle.neck!;
  if (Math.abs(a) < isle.ra * 1.2 && b > n.from - 0.2 && b < isle.rb * 1.2) {
    const g = fieldAt(isle, a, b);
    // The lawn itself, behind the cliff's edge, stays plain lawn.
    const lawn = b < n.from + 2;
    const off = Math.abs(a - n.a) - n.half;
    // Beside the neck's root the lawn is plain lawn (not the deck's wall).
    if (!g) return lawn ? (off < 0.4 ? 0 : undefined) : NaN;
    if (g.zone === "water") return NaN;
    const onNeck = off < -0.3 && b < 0;
    if (!onNeck && !(g.rho > 1 && lawn) && g.rho > 0.93) return NaN;
    if (isle.trees.some(([ua, ub]) => Math.hypot(a - ua, b - ub) < 0.5)) return NaN;
    return g.h;
  }
  if (corner) {
    const [ca, cb] = toField(corner, x, z);
    const g = Math.abs(ca) < corner.ra * 1.2 && Math.abs(cb) < corner.rb * 1.2 ? fieldAt(corner, ca, cb) : null;
    if (g) return g.h;
  }
  return undefined;
}

/** Bounds [cx, cz, halfX, halfZ] of the land past the coast: the neck from
 * the lawn's edge, and the headland (core/golfSites.ts mirrors them). */
export function golfLand(world: GolfWorld): [number[], number[]] {
  const { isle } = GOLF_HOLES[world];
  const n = isle.neck!;
  const box = (a0: number, a1: number, b0: number, b1: number) => {
    const p = toWorld(isle, a0, b0),
      q = toWorld(isle, a1, b1);
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(p[0] - q[0]) / 2, Math.abs(p[1] - q[1]) / 2].map((v) => Math.round(v * 100) / 100);
  };
  return [box(n.a - n.half, n.a + n.half, n.from + 0.3, -isle.rb * 0.7), box(-isle.ra * 1.18, isle.ra * 1.18, -isle.rb * 1.18, isle.rb * 1.18)];
}

/** Footprints on the island's lawn [name, x, z, rx, rz] (for the land test). */
export function cornerPieces(world: GolfWorld): [string, number, number, number, number][] {
  const { tee, corner: C } = GOLF_HOLES[world];
  const out: [string, number, number, number, number][] = [["tee", tee[0], tee[1], 1.3, 1.3]];
  if (!C) return out;
  const along = Math.abs(C.b[1]);
  out.push(["practice", C.at[0], C.at[1], (along ? C.ra : C.rb) * 1.17, (along ? C.rb : C.ra) * 1.17]);
  for (const [x, z] of C.path ?? []) out.push(["path", x, z, 0.6, 0.6]);
  return out;
}
