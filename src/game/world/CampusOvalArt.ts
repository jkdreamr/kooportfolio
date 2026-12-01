import type { Tier } from "../../stage/contract";
import type { CampusPart } from "./CampusDistrictParts";

/**
 * The Oval's dressing (lazy chunk; parcel-local units, CampusDistrictArt
 * draws the path and lawn discs). Plain CampusParts in the district's own
 * shape/kind batches, so StaticBatch bakes them into the draws it already
 * has: no new meshes, materials or textures. Everything is a low ground
 * piece or a thin post off the path, never a walk solid.
 */
const CZ = 21; // Oval centre (local z)
const LAWN = [10.9, 7.7] as const; // lawn disc radii; its top is y 0.43

export function campusOvalParts(tier: Tier): CampusPart[] {
  const out: CampusPart[] = [];
  const add = (
    shape: CampusPart["shape"],
    p: CampusPart["p"],
    s: CampusPart["s"],
    c: string,
    turn = 0,
    k?: CampusPart["k"],
  ) => out.push({ shape, p, s, c, r: [0, turn, 0], ...(k ? { k } : {}) });
  const ring = (t: number, a: number, b: number) =>
    [Math.cos(t) * a, CZ + Math.sin(t) * b] as const;

  // Mown stripes: every other 1.45-wide band a shade darker, stopping short
  // of the edge like a mower's border pass (rectangle corners stay inside).
  const bands = 15,
    w = (LAWN[0] * 2) / bands;
  for (let i = 1; i < bands; i += 2) {
    const x = -LAWN[0] + w * (i + 0.5),
      edge = (Math.abs(x) + w / 2) / LAWN[0];
    const len = 2 * LAWN[1] * Math.sqrt(1 - edge * edge) - 0.5;
    add("block", [x, 0.44, CZ], [w, 0.02, len], "#61913d");
  }

  // Sandstone curb between the path and the lawn.
  const curbs = 40;
  for (let i = 0; i < curbs; i++) {
    const t0 = (i / curbs) * Math.PI * 2,
      t1 = ((i + 1) / curbs) * Math.PI * 2;
    const [x0, z0] = ring(t0, LAWN[0] + 0.06, LAWN[1] + 0.06),
      [x1, z1] = ring(t1, LAWN[0] + 0.06, LAWN[1] + 0.06);
    add(
      "block",
      [(x0 + x1) / 2, 0.42, (z0 + z1) / 2],
      [Math.hypot(x1 - x0, z1 - z0) * 1.04, 0.1, 0.2],
      "#c2a874",
      Math.atan2(-(z1 - z0), x1 - x0),
    );
  }

  // The red flower "S" at the Main Quad end. An S reads the same turned
  // half round, so it reads from the Palm Drive arrival and from above.
  const reds = ["#c8313b", "#d94653", "#b52a36"];
  const S = 2.4,
    r = 0.5 * S,
    sz = CZ - 4.4;
  let n = 0;
  const arc = (cv: number, from: number, to: number) => {
    const steps = 14;
    for (let k = 0; k <= steps; k++) {
      if (cv < 0 && k === 0) continue; // shared middle point
      const t = from + ((to - from) * k) / steps;
      add(
        "round",
        [Math.cos(t) * r, 0.45, sz - (cv * S + Math.sin(t) * r)],
        [0.3, 0.12, 0.3],
        reds[n++ % reds.length],
      );
    }
  };
  arc(0.5, 0.35, 1.5 * Math.PI); // top bowl: upper right, over, to the middle
  arc(-0.5, 0.5 * Math.PI, -0.85 * Math.PI); // lower bowl: middle, right, under

  // Lamp posts just outside the path, clear of Palm Drive and the palms.
  for (const deg of [30, 75, 105, 150, 210, 255, 285, 330]) {
    const [x, z] = ring((deg * Math.PI) / 180, 13.4, 10.1);
    add("stone", [x, 0.36, z], [0.34, 0.34, 0.34], "#3b4038");
    add("column", [x, 1.6, z], [0.065, 2.2, 0.065], "#3b4038");
    // Frosted globe: plain, not the sandstone detail its tint would get.
    add("round", [x, 2.82, z], [0.15, 0.2, 0.15], "#f4e7c2", 0, "plain");
    add("dome", [x, 2.98, z], [0.2, 0.13, 0.2], "#3b4038");
  }
  // CampusDistrictArt's bench, turned by `a`.
  const bench = (x: number, z: number, a = 0) => {
    const at = (px: number, py: number, pz: number): CampusPart["p"] => [
      x + px * Math.cos(a) + pz * Math.sin(a),
      py,
      z - px * Math.sin(a) + pz * Math.cos(a),
    ];
    for (const leg of [-1, 1])
      add("stone", at(leg * 0.85, 0.48, 0), [0.22, 0.55, 0.65], "#6a6950", a);
    add("stone", at(0, 0.8, 0), [2.6, 0.18, 0.8], "#987047", a);
    add("stone", at(0, 1.3, -0.36), [2.6, 0.75, 0.16], "#ae8351", a);
  };
  // The study table and its benches in the grove west of the Oval.
  add("stone", [-21.5, 1.3, 23.5], [4.8, 0.22, 1.6], "#aa8553");
  for (const x of [-23.5, -19.5])
    add("stone", [x, 0.75, 23.5], [0.28, 1.1, 1.3], "#776445");
  bench(-21.5, 25);
  bench(-21.5, 22, Math.PI);

  // Palm Drive's sandstone gate piers and their banners; a bench each side
  // of the Oval, facing in.
  for (const side of [-1, 1]) {
    bench(side * 15.7, 22, (side * Math.PI) / 2);
    add("stone", [side * 5.4, 1.4, 35], [1.2, 2.7, 1.2], "#ccae77");
    add("stone", [side * 5.4, 2.8, 35], [1.5, 0.25, 1.5], "#e5cb98");
    add("column", [side * 6.8, 2.9, 34.7], [0.07, 5.3, 0.07], "#87724b");
    add("stone", [side * 6.8 + 0.65, 4.7, 34.7], [1.3, 1.6, 0.08], "#96382e");
    add("block", [side * 6.8 + 0.65, 4.7, 34.76], [0.16, 1, 0.05], "#e2c48d");
  }
  if (tier === "low") return out;

  // Pink and white beds flanking the Palm Drive end of the lawn.
  for (const side of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const t = Math.PI / 2 + side * (0.2 + k * 0.07);
      const [x, z] = ring(t, LAWN[0] - 1.1, LAWN[1] - 1.1);
      add("round", [x, 0.45, z], [0.32, 0.12, 0.32], k % 2 ? "#f1e4e6" : "#e57d9e");
    }

  // A few picnic blankets (and a basket) off the axis path.
  for (const [x, z, turn, c] of [
    [-5.6, 24, 0.3, "#c4473f"],
    [5.9, 19.4, -0.4, "#3f6ea3"],
    [-4.6, 17.6, 0.9, "#e0b54a"],
  ] as const)
    add("block", [x, 0.462, z], [1.5, 0.04, 1.1], c, turn);
  add("stone", [-5.2, 0.58, 23.8], [0.34, 0.24, 0.26], "#9a6b3c", 0.3);
  return out;
}
