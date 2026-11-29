/**
 * Hole terrain (PLAN_GOLF §3.3): closed-form height and surface functions
 * built from a hole's data. The scene builds its meshes from exactly these,
 * and the sim reads exactly these, so what you see is what the ball feels.
 * Allocation-free per call; per-hole tables are built once and cached.
 */
import { cellKey, type Field, type TreeIndex } from "./simulate";
import { CUP_RADIUS } from "./ground";
import type { Course, CourseTuning, Ellipse, Hole, Surface, Tree, Vec2 } from "./types";

const len2 = (x: number, z: number) => Math.sqrt(x * x + z * z);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------ noise */
function hash2(ix: number, iz: number, seed: number) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function valueNoise(x: number, z: number, seed: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const fx = x - ix,
    fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx),
    uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed),
    b = hash2(ix + 1, iz, seed),
    c = hash2(ix, iz + 1, seed),
    d = hash2(ix + 1, iz + 1, seed);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1;
}

/* ----------------------------------------------------------- tables */
type Tables = {
  n: number;
  ax: Float64Array;
  az: Float64Array;
  dx: Float64Array;
  dz: Float64Array;
  len: Float64Array;
  s0: Float64Array;
  /** Station of each vertex and the rise tangents (Hermite). */
  vs: Float64Array;
  m: Float64Array;
  total: number;
  /** Scratch per segment. */
  dist: Float64Array;
  ss: Float64Array;
  dd: Float64Array;
  greenH: number;
  teeH: number;
  /** Green: direction of play into it (unit) and its front radius. */
  gux: number;
  guz: number;
  gFront: number;
  greenCos: number;
  greenSin: number;
  bunkerCos: Float64Array;
  bunkerSin: Float64Array;
  /** Unit direction from each bunker toward the green. */
  bunkerTx: Float64Array;
  bunkerTz: Float64Array;
  waterLevel: Float64Array;
  teeBoxes: { x: number; z: number; ux: number; uz: number; level: number }[];
};
const tables = new WeakMap<Hole, Tables>();

function build(hole: Hole): Tables {
  const n = hole.line.length - 1;
  const t: Tables = {
    n,
    ax: new Float64Array(n),
    az: new Float64Array(n),
    dx: new Float64Array(n),
    dz: new Float64Array(n),
    len: new Float64Array(n),
    s0: new Float64Array(n),
    vs: new Float64Array(n + 1),
    m: new Float64Array(n + 1),
    total: 0,
    dist: new Float64Array(n),
    ss: new Float64Array(n),
    dd: new Float64Array(n),
    greenH: 0,
    teeH: 0,
    gux: 0,
    guz: -1,
    gFront: 10,
    greenCos: 1,
    greenSin: 0,
    bunkerCos: new Float64Array(hole.bunkers.length),
    bunkerSin: new Float64Array(hole.bunkers.length),
    bunkerTx: new Float64Array(hole.bunkers.length),
    bunkerTz: new Float64Array(hole.bunkers.length),
    waterLevel: new Float64Array(hole.water.length),
    teeBoxes: [],
  };
  let s = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = hole.line[i],
      [x1, z1] = hole.line[i + 1];
    const l = len2(x1 - x0, z1 - z0);
    t.ax[i] = x0;
    t.az[i] = z0;
    t.dx[i] = (x1 - x0) / l;
    t.dz[i] = (z1 - z0) / l;
    t.len[i] = l;
    t.s0[i] = s;
    t.vs[i] = s;
    s += l;
  }
  t.vs[n] = s;
  t.total = s;
  const r = hole.base.rise;
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n, i + 1);
    t.m[i] = (r[b] - r[a]) / (t.vs[b] - t.vs[a] || 1);
  }
  const g = hole.green;
  t.greenCos = Math.cos(-(g.rot ?? 0));
  t.greenSin = Math.sin(-(g.rot ?? 0));
  t.gux = t.dx[n - 1];
  t.guz = t.dz[n - 1];
  t.gFront = ellipseRadius(g, t.gux, t.guz);
  hole.bunkers.forEach((b, i) => {
    t.bunkerCos[i] = Math.cos(-(b.rot ?? 0));
    t.bunkerSin[i] = Math.sin(-(b.rot ?? 0));
    const vx = g.x - b.x,
      vz = g.z - b.z;
    const l = len2(vx, vz) || 1;
    t.bunkerTx[i] = vx / l;
    t.bunkerTz[i] = vz / l;
  });
  tables.set(hole, t);
  // Levels need riseAt, which needs the table registered.
  // The green is built to meet the approach: its front edge sits at the
  // ground level there, whatever its own tilt and tiers do behind it.
  const fx = g.x - t.gux * t.gFront,
    fz = g.z - t.guz * t.gFront;
  t.greenH = riseAt(t, hole, stationOf(hole, fx, fz, t).s) - greenShape(hole, t, fx, fz);
  t.teeH = riseAt(t, hole, 0) + 0.35;
  hole.water.forEach((w, i) => {
    let cx = 0,
      cz = 0;
    for (const [px, pz] of w.pts) {
      cx += px;
      cz += pz;
    }
    cx /= w.pts.length;
    cz /= w.pts.length;
    t.waterLevel[i] = w.level ?? riseAt(t, hole, stationOf(hole, cx, cz, t).s) - 0.5;
  });
  t.teeBoxes.push({ x: hole.tee[0], z: hole.tee[1], ux: t.dx[0], uz: t.dz[0], level: t.teeH });
  if (hole.obTee) {
    const s = stationOf(hole, hole.obTee[0], hole.obTee[1], t).s;
    const seg = segmentAt(t, s);
    t.teeBoxes.push({ x: hole.obTee[0], z: hole.obTee[1], ux: t.dx[seg], uz: t.dz[seg], level: heightAt(hole, hole.obTee[0], hole.obTee[1]) + 0.05 });
  }
  return t;
}
const tab = (hole: Hole) => tables.get(hole) ?? build(hole);

function ellipseRadius(e: Ellipse, ux: number, uz: number) {
  const c = Math.cos(-(e.rot ?? 0)),
    s = Math.sin(-(e.rot ?? 0));
  const lx = ux * c - uz * s,
    lz = ux * s + uz * c;
  return 1 / Math.sqrt((lx / e.rx) ** 2 + (lz / e.rz) ** 2);
}
function segmentAt(t: Tables, s: number) {
  for (let i = t.n - 1; i >= 0; i--) if (s >= t.s0[i]) return i;
  return 0;
}

const st = { s: 0, d: 0, near: 0 };
/** Station (s, along the line) and signed offset (d, + = right) of a point,
 * blended across segments so a dogleg has no seam. */
export function stationOf(hole: Hole, x: number, z: number, t = tab(hole)) {
  let best = Infinity;
  for (let i = 0; i < t.n; i++) {
    const rx = x - t.ax[i],
      rz = z - t.az[i];
    let u = rx * t.dx[i] + rz * t.dz[i];
    if (i > 0 && u < 0) u = 0;
    if (i < t.n - 1 && u > t.len[i]) u = t.len[i];
    const px = rx - t.dx[i] * u,
      pz = rz - t.dz[i] * u;
    const dist = len2(px, pz);
    t.dist[i] = dist;
    t.ss[i] = t.s0[i] + u;
    t.dd[i] = -t.dz[i] * rx + t.dx[i] * rz;
    if (dist < best) best = dist;
  }
  if (t.n === 1) {
    st.s = t.ss[0];
    st.d = t.dd[0];
  } else {
    let ws = 0,
      s = 0,
      d = 0;
    for (let i = 0; i < t.n; i++) {
      // Blend weight: 1 at the nearest segment, 0 beyond 30 m further.
      const u = 1 - (t.dist[i] - best) / 30;
      if (u <= 0) continue;
      const w = u * u * u;
      ws += w;
      s += t.ss[i] * w;
      // Lateral offset: the clamped segment's distance with its own sign.
      d += Math.sign(t.dd[i] || 1) * t.dist[i] * w;
    }
    st.s = s / ws;
    st.d = d / ws;
  }
  st.near = best;
  return st;
}

function riseAt(t: Tables, hole: Hole, s: number) {
  const r = hole.base.rise;
  if (s <= 0) return r[0] + t.m[0] * s * 0.3;
  if (s >= t.total) return r[t.n];
  let i = segmentAt(t, s);
  if (i >= t.n) i = t.n - 1;
  const h = t.vs[i + 1] - t.vs[i];
  const u = (s - t.vs[i]) / h;
  const u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * r[i] +
    (u3 - 2 * u2 + u) * h * t.m[i] +
    (-2 * u3 + 3 * u2) * r[i + 1] +
    (u3 - u2) * h * t.m[i + 1]
  );
}

/** Fairway half-width at a station, with a natural wobble on each side. */
export function fairwayHalf(hole: Hole, s: number, side: number) {
  const t = tab(hole);
  const f = hole.fairway;
  let hw: number;
  if (s <= 0) hw = f[0];
  // Past the green's centre the fairway line runs out within a few metres.
  else if (s >= t.total) hw = f[t.n] * Math.max(0, 1 - (s - t.total) / 6);
  else {
    const i = Math.min(t.n - 1, segmentAt(t, s));
    const u = (s - t.vs[i]) / (t.vs[i + 1] - t.vs[i]);
    hw = f[i] + (f[i + 1] - f[i]) * u;
  }
  // The fairway starts where it is 4 m wide (a ramp of half-widths from 0).
  if (hw < 4) return 0;
  const seed = hole.base.seed + (side > 0 ? 17 : 0);
  return hw + 1.3 * Math.sin(s * 0.045 + seed) + 0.7 * Math.sin(s * 0.13 + seed * 2.3);
}

/* -------------------------------------------------------------- geometry */
/** Normalised ellipse radius² of a point (1 at the edge). */
function ellipseQ(e: Ellipse, cos: number, sin: number, x: number, z: number, grow = 0) {
  const px = x - e.x,
    pz = z - e.z;
  const lx = px * cos - pz * sin,
    lz = px * sin + pz * cos;
  const rx = e.rx + grow,
    rz = e.rz + grow;
  return (lx * lx) / (rx * rx) + (lz * lz) / (rz * rz);
}
/** Signed distance to a polygon (negative inside). */
export function polygonDistance(pts: readonly Vec2[], x: number, z: number) {
  let inside = false,
    best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i],
      [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    const ex = xi - xj,
      ez = zi - zj;
    const l2 = ex * ex + ez * ez || 1;
    let u = ((x - xj) * ex + (z - zj) * ez) / l2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const d = len2(x - xj - ex * u, z - zj - ez * u);
    if (d < best) best = d;
  }
  return inside ? -best : best;
}
function polylineDistance(pts: readonly Vec2[], x: number, z: number) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1];
    const ex = bx - ax,
      ez = bz - az;
    const l2 = ex * ex + ez * ez || 1;
    let u = ((x - ax) * ex + (z - az) * ez) / l2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const d = len2(x - ax - ex * u, z - az - ez * u);
    if (d < best) best = d;
  }
  return best;
}

/** How far outside the green ellipse a point is, roughly in metres. */
function greenOut(hole: Hole, t: Tables, x: number, z: number) {
  const g = hole.green;
  const q = ellipseQ(g, t.greenCos, t.greenSin, x, z);
  return (Math.sqrt(q) - 1) * Math.sqrt(g.rx * g.rz);
}

/** The putting surface's own shape relative to its centre height. */
function greenShape(hole: Hole, t: Tables, x: number, z: number) {
  const g = hole.green;
  const px = x - g.x,
    pz = z - g.z;
  let h = g.tilt[0] * px + g.tilt[1] * pz;
  for (const tier of g.tiers) {
    const a = tier.dir[0] * px + tier.dir[1] * pz;
    h += tier.h * (smooth(tier.at - tier.w / 2, tier.at + tier.w / 2, a) - 0.5);
  }
  for (const m of g.mounds) {
    const d = len2(x - m.x, z - m.z);
    if (d < m.r) h += m.h * 0.5 * (1 + Math.cos((Math.PI * d) / m.r));
  }
  if (g.bowl) {
    const q = ellipseQ(g, t.greenCos, t.greenSin, x, z);
    h += g.bowl * Math.min(q, 1.8);
  }
  if (g.falseFront) {
    const f = px * t.gux + pz * t.guz; // + toward the back
    h -= g.falseFront.h * smooth(-t.gFront + g.falseFront.w, -t.gFront, f);
  }
  return h;
}

/** Length of the ramp at each end of a terrace. */
export const TERRACE_RAMP = 25;

/** Terrain height (metres) at hole-local (x, z). Under water this is the bed. */
export function heightAt(hole: Hole, x: number, z: number): number {
  const t = tab(hole);
  const { s, d } = stationOf(hole, x, z, t);
  let h = riseAt(t, hole, s);
  // Rolling ground: two octaves of seeded value noise.
  const seed = hole.base.seed;
  let amp = hole.base.amp;
  const gOut = greenOut(hole, t, x, z);
  const teeD = len2(x - hole.tee[0], z - hole.tee[1]);
  amp *= smooth(hole.green.fringe + 2, hole.green.fringe + 12, gOut) * smooth(6, 16, teeD);
  if (amp > 0) h += amp * (valueNoise(x / 34, z / 34, seed) + 0.35 * valueNoise(x / 11, z / 11, seed + 7));
  for (const sh of hole.shapes) {
    if (sh.k === "mound") {
      const r = len2(x - sh.x, z - sh.z);
      if (r < sh.r) h += sh.h * 0.5 * (1 + Math.cos((Math.PI * r) / sh.r));
    } else if (sh.k === "step") h += sh.h * smooth(sh.s - sh.w / 2, sh.s + sh.w / 2, s);
    else {
      const along = smooth(sh.s0 - TERRACE_RAMP, sh.s0, s) * (1 - smooth(sh.s1, sh.s1 + TERRACE_RAMP, s));
      if (along > 0) {
        const lat = sh.d >= 0 ? smooth(sh.d - sh.w / 2, sh.d + sh.w / 2, d) : smooth(-sh.d - sh.w / 2, -sh.d + sh.w / 2, -d);
        h += sh.h * lat * along;
      }
    }
  }
  // Cliffs beyond the corridor.
  if (hole.sides.left === "cliff") h -= 30 * smooth(hole.bounds, hole.bounds + 14, -d);
  if (hole.sides.right === "cliff") h -= 30 * smooth(hole.bounds, hole.bounds + 14, d);
  // Tee boxes: level platforms.
  for (const box of t.teeBoxes) {
    const rx = x - box.x,
      rz = z - box.z;
    const a = rx * box.ux + rz * box.uz,
      b = -rx * box.uz + rz * box.ux;
    const out = Math.max(Math.abs(a + 2) - 5, Math.abs(b) - 3.5, 0);
    const w = 1 - smooth(0, box === t.teeBoxes[0] ? 3.5 : 11, out);
    if (w > 0) h += (box.level - h) * w;
  }
  // Green and its surround: level, then its own shape.
  const g = hole.green;
  const wg = 1 - smooth(g.fringe + 0.5, g.fringe + 14, gOut);
  if (wg > 0) {
    // Outside the putting surface its shape is held at the edge, so the
    // surround eases from the edge height to the ground around it.
    let sx = x,
      sz = z;
    const q = ellipseQ(g, t.greenCos, t.greenSin, x, z);
    if (q > 1) {
      const k = 1 / Math.sqrt(q);
      sx = g.x + (x - g.x) * k;
      sz = g.z + (z - g.z) * k;
    }
    const target = t.greenH + greenShape(hole, t, sx, sz);
    h += (target - h) * wg;
  }
  // Bunkers: flat floor, sloped sides, a face toward the green.
  for (let i = 0; i < hole.bunkers.length; i++) {
    const b = hole.bunkers[i];
    const q = ellipseQ(b, t.bunkerCos[i], t.bunkerSin[i], x, z);
    if (q > 1.8) continue;
    const r = Math.sqrt(q);
    const depth = b.depth ?? 0.6;
    h -= depth * smooth(1.02, 0.62, r);
    // The face rises on the green side, but never onto the putting surface.
    if (b.lip && gOut > g.fringe + 0.2) {
      const vx = x - b.x,
        vz = z - b.z;
      const l = len2(vx, vz) || 1;
      const face = Math.max(0, (vx * t.bunkerTx[i] + vz * t.bunkerTz[i]) / l);
      h += b.lip * face * Math.exp(-(((r - 1.12) / 0.16) ** 2));
    }
  }
  // Water: banks down to a bed below the level.
  for (let i = 0; i < hole.water.length; i++) {
    const sd = polygonDistance(hole.water[i].pts, x, z);
    if (sd < 3) {
      const k = smooth(2.5, -2.5, sd);
      h += (t.waterLevel[i] - 1.2 - h) * k;
    }
  }
  for (const p of hole.penalty) {
    const sd = polygonDistance(p.pts, x, z);
    if (sd < 3) h -= 1.1 * smooth(2.5, -2.5, sd);
  }
  for (const r of hole.rocks) {
    const dd = len2(x - r.x, z - r.z);
    if (dd < r.r) h += (r.h ?? 1.2) * Math.sqrt(1 - (dd / r.r) ** 2);
  }
  return h;
}

/** The green's level (centre height). */
export const greenLevel = (hole: Hole) => tab(hole).greenH;
export const holeLength = (hole: Hole) => tab(hole).total;
export const teeBoxes = (hole: Hole) => tab(hole).teeBoxes;
export const waterLevelOf = (hole: Hole, i: number) => tab(hole).waterLevel[i];

/** Surface at hole-local (x, z) (§3.3 priority order). `pin` adds the cup. */
export function surfaceAt(hole: Hole, x: number, z: number, pin?: Vec2 | null): Surface {
  const t = tab(hole);
  if (pin && (x - pin[0]) ** 2 + (z - pin[1]) ** 2 < CUP_RADIUS * CUP_RADIUS) return "cup";
  const g = hole.green;
  const gq = ellipseQ(g, t.greenCos, t.greenSin, x, z);
  if (gq <= 1) return "green";
  if (ellipseQ(g, t.greenCos, t.greenSin, x, z, g.fringe) <= 1) return "fringe";
  let face = false;
  for (let i = 0; i < hole.bunkers.length; i++) {
    const q = ellipseQ(hole.bunkers[i], t.bunkerCos[i], t.bunkerSin[i], x, z);
    if (q <= 1) return "bunker";
    // The grassed face and lip round a bunker play as rough.
    if (q <= 1.42 * 1.42) face = true;
  }
  for (const w of hole.water) {
    const sd = polygonDistance(w.pts, x, z);
    if (sd < 0) return "water";
    if (sd < 2.5) face = true;
  }
  for (const p of hole.penalty) {
    const sd = polygonDistance(p.pts, x, z);
    if (sd < 0) return "penalty";
    if (sd < 2.5) face = true;
  }
  for (const r of hole.rocks) {
    const d2 = (x - r.x) ** 2 + (z - r.z) ** 2;
    if (d2 < r.r * r.r) return "rock";
    // The broken ground round an outcrop plays as rough.
    if (d2 < r.r * r.r * 2.1) face = true;
  }
  for (const p of hole.paths) if (polylineDistance(p.pts, x, z) < (p.w ?? 2.8) / 2) return "path";
  for (const box of t.teeBoxes) {
    const rx = x - box.x,
      rz = z - box.z;
    const a = rx * box.ux + rz * box.uz,
      b = -rx * box.uz + rz * box.ux;
    if (a > -7 && a < 3 && Math.abs(b) < 3.5) return "tee";
  }
  const { s, d } = stationOf(hole, x, z, t);
  if (s < -14 || s > t.total + g.rz + 34) return "ob";
  if (face && Math.abs(d) <= hole.bounds) return "rough";
  const side = d >= 0 ? 1 : -1;
  const ad = Math.abs(d);
  const hw = fairwayHalf(hole, s, side);
  if (hw > 0 && ad <= hw) return "fairway";
  if (ad <= (hw > 0 ? hw : 0) + hole.firstCut && hw > 0) return "firstCut";
  if (ad <= hole.bounds) return "rough";
  const kind = side > 0 ? hole.sides.right : hole.sides.left;
  if (kind === "deep") return ad < hole.bounds + 30 ? "deep" : "ob";
  if (kind === "water") return "water";
  return "ob";
}

/** Water surface height at (x, z) (inside a pond, or a water side). */
export function waterLevelAt(hole: Hole, x: number, z: number) {
  const t = tab(hole);
  for (let i = 0; i < hole.water.length; i++) if (polygonDistance(hole.water[i].pts, x, z) < 0) return t.waterLevel[i];
  return heightAt(hole, x, z) + 0.2;
}

/* ------------------------------------------------------------- trees */
const SPECIES = {
  oak: { trunkR: 0.38, trunkH: 2.1, cy: 4.4, crx: 4.6, cry: 2.7 },
  eucalyptus: { trunkR: 0.3, trunkH: 7.5, cy: 11.5, crx: 3.3, cry: 5.5 },
  pine: { trunkR: 0.28, trunkH: 5.6, cy: 9, crx: 2.9, cry: 3.4 },
  maple: { trunkR: 0.25, trunkH: 2.4, cy: 4.6, crx: 3.2, cry: 2.8 },
} as const;
const treeCache = new WeakMap<Hole, Tree[]>();
/** Every tree on the hole, expanded once from its zones (deterministic). */
export function treesOf(hole: Hole): Tree[] {
  const hit = treeCache.get(hole);
  if (hit) return hit;
  const out: Tree[] = [];
  const add = (x: number, z: number, species: Tree["species"], size: number, tint: number) => {
    const p = SPECIES[species];
    out.push({
      x,
      z,
      y: heightAt(hole, x, z),
      species,
      trunkR: p.trunkR * size,
      trunkH: p.trunkH * size,
      cy: p.cy * size,
      crx: p.crx * size,
      cry: p.cry * size,
      tint,
    });
  };
  for (const sp of hole.specimens ?? []) add(sp.x, sp.z, sp.species, sp.size, 0.5);
  for (const zone of hole.trees) {
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of zone.pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    // Groves, not a grid: clusters of three to seven trees of mixed sizes,
    // as many trees in all as the zone's density asks for.
    const area = (maxX - minX) * (maxZ - minZ);
    const want = Math.round((area * zone.density) / 100);
    let k = 0,
      made = 0;
    for (let c = 0; made < want && c < want * 3; c++) {
      const cx = minX + hash2(c, 21, zone.seed) * (maxX - minX),
        cz = minZ + hash2(c, 22, zone.seed) * (maxZ - minZ);
      if (polygonDistance(zone.pts, cx, cz) > 0) continue;
      const n = 3 + Math.floor(hash2(c, 23, zone.seed) * 5);
      const spread = 5 + hash2(c, 24, zone.seed) * 8;
      for (let t = 0; t < n && made < want; t++) {
        k++;
        const ang = hash2(k, 1, zone.seed) * Math.PI * 2;
        const r = spread * Math.sqrt(hash2(k, 2, zone.seed));
        const x = cx + Math.cos(ang) * r,
          z = cz + Math.sin(ang) * r;
        if (polygonDistance(zone.pts, x, z) > 3) continue;
        const surf = surfaceAt(hole, x, z);
        if (surf !== "rough" && surf !== "deep" && surf !== "ob") continue;
        const { s, d } = stationOf(hole, x, z);
        const hw = fairwayHalf(hole, s, d >= 0 ? 1 : -1);
        const p = SPECIES[zone.species];
        if (Math.abs(d) < hw + p.crx * 0.6 + 2) continue;
        if (greenOut(hole, tab(hole), x, z) < hole.green.fringe + 5) continue;
        if (out.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 9)) continue;
        // The middle of a grove grows tallest.
        const size = (0.7 + hash2(k, 3, zone.seed) * 0.45) * (1.15 - (0.3 * r) / spread);
        add(x, z, zone.species, size, hash2(k, 4, zone.seed));
        made++;
      }
    }
  }
  // Tree lines framing the hole just beyond its bounds, both sides.
  const frame = hole.frame ?? (hole.trees[0] ? [hole.trees[0].species] : []);
  if (frame.length) {
    const L = tab(hole).total;
    let k = 0;
    for (const side of [-1, 1] as const) {
      const kind = side < 0 ? hole.sides.left : hole.sides.right;
      if (kind === "cliff" || kind === "water") continue;
      // Mixed sizes, so a line never reads as planted.
      for (let s = -10; s < L + 30; s += 7) {
        k++;
        const r1 = hash2(k, 11, hole.base.seed),
          r2 = hash2(k, 12, hole.base.seed);
        if (r1 < 0.18) continue;
        const d = side * (hole.bounds + 4 + r2 * 18);
        const p = linePoint(hole, s + r1 * 5, d);
        const x = p[0],
          z = p[1];
        const surf = surfaceAt(hole, x, z);
        if (surf !== "rough" && surf !== "deep" && surf !== "ob") continue;
        if (greenOut(hole, tab(hole), x, z) < hole.green.fringe + 6) continue;
        if (out.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 36)) continue;
        add(x, z, frame[Math.floor(r2 * 97) % frame.length], 0.62 + hash2(k, 15, hole.base.seed) * 0.8, hash2(k, 13, hole.base.seed));
      }
    }
  }
  treeCache.set(hole, out);
  return out;
}

/** A point at station s and lateral offset d (+ right) along the line. */
export function linePoint(hole: Hole, s: number, d: number): [number, number] {
  const t = tab(hole);
  let i = segmentAt(t, Math.max(0, s));
  if (i >= t.n) i = t.n - 1;
  const u = s - t.s0[i];
  return [t.ax[i] + t.dx[i] * u - t.dz[i] * d, t.az[i] + t.dz[i] * u + t.dx[i] * d];
}

const indexCache = new WeakMap<Hole, TreeIndex>();
export function treeIndex(hole: Hole): TreeIndex {
  const hit = indexCache.get(hole);
  if (hit) return hit;
  const trees = treesOf(hole);
  const cell = 8;
  const cells = new Map<number, number[]>();
  let top = -Infinity;
  trees.forEach((tr, i) => {
    top = Math.max(top, tr.y + tr.cy + tr.cry);
    const r = Math.max(tr.crx, tr.trunkR);
    for (let cx = Math.floor((tr.x - r) / cell); cx <= Math.floor((tr.x + r) / cell); cx++)
      for (let cz = Math.floor((tr.z - r) / cell); cz <= Math.floor((tr.z + r) / cell); cz++) {
        const key = cellKey(cx, cz);
        const list = cells.get(key);
        if (list) list.push(i);
        else cells.set(key, [i]);
      }
  });
  const index = { trees, cell, cells, top };
  indexCache.set(hole, index);
  return index;
}

/* -------------------------------------------------------------- field */
/** Hole extents in its own frame, for meshes and maps. */
export function holeBounds(hole: Hole, margin = 0) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [x, z] of hole.line) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  const g = hole.green;
  const pad = hole.bounds + margin;
  return {
    minX: Math.min(minX, g.x - g.rx) - pad,
    maxX: Math.max(maxX, g.x + g.rx) + pad,
    minZ: Math.min(minZ, g.z - g.rz - 34) - pad,
    maxZ: Math.max(maxZ, 14) + pad,
  };
}
const maxCache = new WeakMap<Hole, number>();
function maxHeight(hole: Hole) {
  const hit = maxCache.get(hole);
  if (hit !== undefined) return hit;
  const b = holeBounds(hole, 10);
  let m = -Infinity;
  for (let x = b.minX; x <= b.maxX; x += 3) for (let z = b.minZ; z <= b.maxZ; z += 3) m = Math.max(m, heightAt(hole, x, z));
  m += 1.5;
  maxCache.set(hole, m);
  return m;
}

/**
 * The sim's height: `heightAt` sampled on a 0.5 m lattice (built lazily in
 * 16 m tiles, deterministic) and interpolated bilinearly — fifteen times
 * cheaper per call, within millimetres of the closed form, and identical to
 * the green mesh, whose vertices sit on the same lattice.
 */
export const LATTICE = 0.5;
const TILE = 32;
const lattices = new WeakMap<Hole, Map<number, Float32Array>>();
export function latticeHeight(hole: Hole) {
  let tiles = lattices.get(hole);
  if (!tiles) {
    tiles = new Map();
    lattices.set(hole, tiles);
  }
  const map = tiles;
  let lastKey = NaN,
    last: Float32Array | null = null;
  return (x: number, z: number) => {
    const gx = x / LATTICE,
      gz = z / LATTICE;
    const ix = Math.floor(gx),
      iz = Math.floor(gz);
    const tx = Math.floor(ix / TILE),
      tz = Math.floor(iz / TILE);
    const key = cellKey(tx, tz);
    let tile = key === lastKey ? last : map.get(key);
    if (!tile) {
      tile = new Float32Array((TILE + 1) * (TILE + 1));
      for (let i = 0; i <= TILE; i++)
        for (let j = 0; j <= TILE; j++) tile[i * (TILE + 1) + j] = heightAt(hole, (tx * TILE + i) * LATTICE, (tz * TILE + j) * LATTICE);
      map.set(key, tile);
    }
    lastKey = key;
    last = tile;
    const li = ix - tx * TILE,
      lj = iz - tz * TILE;
    const fx = gx - ix,
      fz = gz - iz;
    const k = li * (TILE + 1) + lj;
    const a = tile[k],
      b = tile[k + TILE + 1],
      c = tile[k + 1],
      d = tile[k + TILE + 2];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
}

export type HoleField = Field & { readonly hole: Hole; readonly pinXZ: Vec2 };
/** The sim's view of a hole with one pin cut. */
export function holeField(course: Course | { tuning: CourseTuning }, hole: Hole, pin: Vec2): HoleField {
  const trees = treeIndex(hole);
  const height = latticeHeight(hole);
  return {
    hole,
    pinXZ: pin,
    tuning: course.tuning,
    height,
    grad(x, z, out) {
      const e = 0.25;
      out.x = (height(x + e, z) - height(x - e, z)) / (2 * e);
      out.z = (height(x, z + e) - height(x, z - e)) / (2 * e);
    },
    surface: (x, z) => surfaceAt(hole, x, z),
    waterLevel: (x, z) => waterLevelAt(hole, x, z),
    maxHeight: maxHeight(hole),
    pin: { x: pin[0], z: pin[1] },
    trees: trees.trees.length ? trees : null,
    walls: hole.walls,
  };
}

/** A level (or tilted) single-surface field, for tests and calibration. */
export function flatField(
  tuning: CourseTuning,
  surface: Surface = "fairway",
  slope: Vec2 = [0, 0],
  pin: Vec2 | null = null,
): Field {
  return {
    tuning,
    height: (x, z) => slope[0] * x + slope[1] * z,
    grad(_x, _z, out) {
      out.x = slope[0];
      out.z = slope[1];
    },
    surface: () => surface,
    waterLevel: () => 0,
    maxHeight: slope[0] || slope[1] ? 1e9 : 0.5,
    pin: pin ? { x: pin[0], z: pin[1] } : null,
    trees: null,
    walls: [],
  };
}
