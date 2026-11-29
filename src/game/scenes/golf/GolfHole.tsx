/**
 * One hole on screen (PLAN_GOLF §7.1): a coarse terrain grid and a 0.5 m
 * detail mesh for the green, bunkers and tees, both straight from
 * `heightAt` / `surfaceAt` (the sim reads the same functions), flat water,
 * instanced trees and tufts, stone walls and stakes. Switching holes
 * rebuilds geometry, never materials: every material here is one the
 * other scenes already link (sculpted vertex colour, instanced standard
 * with instance colour, plain standard).
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sculptedMaterial } from "../../world/Surface";
import { StaticBatch } from "../../world/StaticBatch";
import { Ball, Box, Cylinder } from "../../world/Models";
import { fairwayHalf, heightAt, holeBounds, LATTICE, polygonDistance, stationOf, surfaceAt, teeBoxes, treeIndex, treesOf, waterLevelOf } from "../../core/golf/terrain";
import { cellKey } from "../../core/golf/simulate";
import type { CourseId, Hole, Surface } from "../../core/golf/types";
import type { Tier } from "../../../stage/contract";

/* ------------------------------------------------------------ palette */
type Palette = Record<Surface, string> & {
  stripe: string;
  greenStripe: string;
  collar: string;
  /** Rough by the fairway, then the long grass further out, and its patches. */
  roughNear: string;
  roughFar: string;
  patch: string;
  lip: string;
  shore: string;
  bed: string;
};
export const PALETTES: Record<CourseId, Palette> = {
  stanford: {
    cup: "#2c3a2c",
    green: "#82d265",
    greenStripe: "#73c257",
    fringe: "#9bd677",
    collar: "#9bd677",
    bunker: "#f4ead0",
    water: "#6fb4cc",
    penalty: "#9c8b6b",
    rock: "#9a958a",
    path: "#dccfb2",
    tee: "#8dca5c",
    fairway: "#94d25f",
    stripe: "#6fae43",
    firstCut: "#79ad4a",
    rough: "#8ea455",
    roughNear: "#86a352",
    roughFar: "#bdb472",
    deep: "#c2b676",
    ob: "#bfb274",
    patch: "#a3a861",
    lip: "#6c9844",
    shore: "#d9cba3",
    bed: "#7aa59e",
  },
  korea: {
    cup: "#2c3a2c",
    green: "#7ccd62",
    greenStripe: "#6dbd55",
    fringe: "#96d274",
    collar: "#96d274",
    bunker: "#f6f0e0",
    water: "#64a8c0",
    penalty: "#9a917a",
    rock: "#9b988f",
    path: "#b9b6ad",
    tee: "#88c75b",
    fairway: "#8ecd5d",
    stripe: "#6aa944",
    firstCut: "#6fa148",
    rough: "#6d9a50",
    roughNear: "#6f9c52",
    roughFar: "#5f8a4a",
    deep: "#5d8648",
    ob: "#5a8346",
    patch: "#7ea35a",
    lip: "#5e8c45",
    shore: "#cfc4a6",
    bed: "#6f9a96",
  },
};

const col = new THREE.Color(),
  tmp = new THREE.Color();
const vary = (x: number, z: number) => Math.sin(x * 0.173 + z * 0.091) * 0.5 + Math.sin(x * 0.051 - z * 0.137) * 0.5;
const fine = (x: number, z: number) => Math.sin(x * 1.37 + z * 0.71) * Math.sin(z * 1.13 - x * 0.53);

function nearWater(hole: Hole, x: number, z: number) {
  let best = Infinity;
  for (const w of hole.water) best = Math.min(best, polygonDistance(w.pts, x, z));
  for (const p of hole.penalty) best = Math.min(best, polygonDistance(p.pts, x, z) + 0.5);
  return best;
}

/** Colour of the ground at (x, z): mown stripes on the fairway, a darker
 * collar and first cut, rough that turns from green to long straw away from
 * the fairway, mottled patches, cream sand with a grass lip, a shoreline. */
export function groundColor(hole: Hole, course: CourseId, x: number, z: number, out: THREE.Color) {
  const P = PALETTES[course];
  const s = surfaceAt(hole, x, z);
  const st = stationOf(hole, x, z);
  const hw = fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1);
  if (s === "fairway") {
    // Mown bands across the hole, and a faint lengthways cut.
    const band = Math.floor(st.s / 10) & 1;
    out.set(band ? P.stripe : P.fairway);
    if (Math.abs(st.d) > hw - 1.3) out.lerp(tmp.set(P.firstCut), 0.55);
  } else if (s === "tee") {
    out.set((Math.floor(x / 2.5) + Math.floor(z / 2.5)) & 1 ? P.stripe : P.tee);
  } else if (s === "green") {
    const band = Math.floor((x * 0.8 + z * 0.6) / 2.5) & 1;
    out.set(band ? P.greenStripe : P.green);
  } else if (s === "fringe") out.set(P.collar);
  else if (s === "firstCut") out.set(P.firstCut);
  else if (s === "bunker") {
    out.set(P.bunker).offsetHSL(0, 0, fine(x * 3, z * 3) * 0.02);
  } else if (s === "rough" || s === "deep" || s === "ob") {
    const edge = Math.abs(st.d) - (hw > 0 ? hw + hole.firstCut : 4);
    const far = THREE.MathUtils.smoothstep(edge + vary(x * 0.7, z * 0.7) * 6, 6, 34);
    out.set(P.roughNear).lerp(tmp.set(P.roughFar), far);
    // Patches: greener hollows and drier rises.
    out.lerp(tmp.set(P.patch), 0.45 * (0.5 + 0.5 * vary(x * 1.9, z * 1.9)));
    // Broad drifts of lighter and darker grass across the hillsides.
    out.offsetHSL(0, 0, 0.08 * vary(x * 0.37 + 11, z * 0.29 - 5));
    // Darker, lusher hollows here and there.
    const lush = vary(x * 0.83 + 40, z * 0.61 - 17);
    if (lush > 0.35) out.lerp(tmp.set(P.lip), (lush - 0.35) * 0.9);
    const w = nearWater(hole, x, z);
    if (w < 3) out.lerp(tmp.set(P.shore), 1 - w / 3);
    // The grass lip round a bunker.
    for (const b of hole.bunkers) {
      const d = Math.hypot((x - b.x) / (b.rx + 1.6), (z - b.z) / (b.rz + 1.6));
      if (d < 1) out.lerp(tmp.set(P.lip), 0.6 * (1 - d * d));
    }
  } else if (s === "water") out.set(P.bed);
  else out.set(P[s]);
  out.offsetHSL(0, 0, fine(x, z) * 0.018 + vary(x * 2.3, z * 2.3) * 0.02);
  return out;
}

/* ------------------------------------------------------------ meshes */
function inEllipse(x: number, z: number, cx: number, cz: number, rx: number, rz: number, rot: number) {
  const c = Math.cos(-rot),
    s = Math.sin(-rot);
  const px = x - cx,
    pz = z - cz;
  const lx = px * c - pz * s,
    lz = px * s + pz * c;
  return (lx * lx) / (rx * rx) + (lz * lz) / (rz * rz) <= 1;
}
/** Where the 0.5 m detail mesh covers the ground (grown by `pad`). */
function inDetail(hole: Hole, x: number, z: number, pad: number) {
  const g = hole.green;
  if (inEllipse(x, z, g.x, g.z, g.rx + g.fringe + 4 + pad, g.rz + g.fringe + 4 + pad, g.rot ?? 0)) return true;
  for (const b of hole.bunkers) if (inEllipse(x, z, b.x, b.z, b.rx + 2.6 + pad, b.rz + 2.6 + pad, b.rot ?? 0)) return true;
  for (const t of teeBoxes(hole)) {
    const rx = x - t.x,
      rz = z - t.z;
    const a = rx * t.ux + rz * t.uz,
      b = -rx * t.uz + rz * t.ux;
    if (a > -9 - pad && a < 5 + pad && Math.abs(b) < 5.5 + pad) return true;
  }
  return false;
}

export const CELL: Record<Tier, number> = { high: 2, medium: 2.5, low: 3.5 };

/** 0..1 how deep under a canopy (x, z) is. */
function canopyShade(ti: ReturnType<typeof treeIndex>, x: number, z: number) {
  const list = ti.cells.get(cellKey(Math.floor(x / ti.cell), Math.floor(z / ti.cell)));
  if (!list) return 0;
  let best = 0;
  for (const i of list) {
    const t = ti.trees[i];
    const r = t.crx * 1.15;
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < r) best = Math.max(best, 1 - (d / r) ** 2);
  }
  return best;
}

/** The coarse terrain: a grid over the corridor and its surrounds. Under
 * the detail mesh it sinks out of sight; at its border it eases down to
 * the apron that runs to the horizon. */
export function buildTerrain(hole: Hole, course: CourseId, cell: number) {
  const b = holeBounds(hole, 52);
  const nx = Math.ceil((b.maxX - b.minX) / cell) + 1,
    nz = Math.ceil((b.maxZ - b.minZ) / cell) + 1;
  const pos = new Float32Array(nx * nz * 3),
    colors = new Float32Array(nx * nz * 3);
  const apron = apronHeight(hole);
  const trees = treeIndex(hole);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = b.minX + i * cell,
        z = b.minZ + j * cell;
      let y = heightAt(hole, x, z);
      if (inDetail(hole, x, z, -cell * 0.9)) y -= 0.6;
      const edge = Math.min(i, j, nx - 1 - i, nz - 1 - j) * cell;
      if (edge < 24) y += (apron - y) * (1 - edge / 24) ** 2;
      const k = (i * nz + j) * 3;
      pos[k] = x;
      pos[k + 1] = y;
      pos[k + 2] = z;
      groundColor(hole, course, x, z, col);
      // Shade and fallen leaves under the trees, so groves sit on the ground.
      const under = canopyShade(trees, x, z);
      if (under > 0) col.multiplyScalar(1 - 0.28 * under);
      colors[k] = col.r;
      colors[k + 1] = col.g;
      colors[k + 2] = col.b;
    }
  const index: number[] = [];
  for (let i = 0; i + 1 < nx; i++)
    for (let j = 0; j + 1 < nz; j++) {
      const a = i * nz + j,
        bb = (i + 1) * nz + j;
      index.push(a, a + 1, bb, bb, a + 1, bb + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Green, fringe, bunkers and tees at the physics lattice (0.5 m): the
 * putting surface you read is exactly the one the ball rolls on. */
export function buildDetail(hole: Hole, course: CourseId, greens: boolean) {
  const b = holeBounds(hole, 0);
  const cells = new Set<number>();
  const key = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);
  const i0 = Math.floor(b.minX / LATTICE),
    i1 = Math.ceil(b.maxX / LATTICE),
    j0 = Math.floor(b.minZ / LATTICE),
    j1 = Math.ceil(b.maxZ / LATTICE);
  for (let i = i0; i < i1; i++)
    for (let j = j0; j < j1; j++) {
      const x = (i + 0.5) * LATTICE,
        z = (j + 0.5) * LATTICE;
      if (!inDetail(hole, x, z, 0)) continue;
      // Putting surfaces (smooth, a soft sheen) and the rest (sand, tees).
      const surf = surfaceAt(hole, x, z);
      if ((surf === "green" || surf === "fringe") === greens) cells.add(key(i, j));
    }
  const verts = new Map<number, number>();
  const pos: number[] = [],
    colors: number[] = [];
  const vert = (i: number, j: number) => {
    const k = key(i, j);
    let v = verts.get(k);
    if (v === undefined) {
      v = pos.length / 3;
      const x = i * LATTICE,
        z = j * LATTICE;
      pos.push(x, heightAt(hole, x, z), z);
      groundColor(hole, course, x, z, col);
      colors.push(col.r, col.g, col.b);
      verts.set(k, v);
    }
    return v;
  };
  const index: number[] = [];
  for (const k of cells) {
    const i = Math.floor(k / 8192) - 4096,
      j = (k % 8192) - 4096;
    const a = vert(i, j),
      bb = vert(i + 1, j),
      c = vert(i, j + 1),
      d = vert(i + 1, j + 1);
    index.push(a, c, bb, bb, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function apronHeight(hole: Hole) {
  const b = holeBounds(hole, 0);
  let m = Infinity;
  for (let x = b.minX; x <= b.maxX; x += 12) for (let z = b.minZ; z <= b.maxZ; z += 12) m = Math.min(m, heightAt(hole, x, z));
  return m - 1.5;
}

/** Water as a fine grid inside each pond, coloured from a pale, sky-tinted
 * shallow edge to a deeper blue in the middle (vertex colours on the
 * terrain's own program, nearly mirror-smooth). */
function buildWater(hole: Hole, course: CourseId) {
  const P = PALETTES[course];
  const edge = new THREE.Color(P.water).lerp(new THREE.Color("#d6eef4"), 0.45);
  const deep = new THREE.Color(P.water).offsetHSL(0.01, 0.05, -0.16);
  const pos: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  const c = new THREE.Color();
  hole.water.forEach((w, wi) => {
    const level = waterLevelOf(hole, wi);
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of w.pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const step = 1.5;
    const nx = Math.ceil((maxX - minX + 4) / step) + 1,
      nz = Math.ceil((maxZ - minZ + 4) / step) + 1;
    const base = pos.length / 3;
    const sd: number[] = [];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = minX - 2 + i * step,
          z = minZ - 2 + j * step;
        const d = polygonDistance(w.pts, x, z);
        sd.push(d);
        pos.push(x, level, z);
        c.copy(deep).lerp(edge, THREE.MathUtils.smoothstep(d, -7, 0.5));
        colors.push(c.r, c.g, c.b);
      }
    for (let i = 0; i + 1 < nx; i++)
      for (let j = 0; j + 1 < nz; j++) {
        const a = i * nz + j,
          b2 = (i + 1) * nz + j;
        // Keep cells reaching up to 1.2 m past the outline (the bank hides
        // the rest under the terrain).
        if (Math.min(sd[a], sd[a + 1], sd[b2], sd[b2 + 1]) > 1.2) continue;
        index.push(base + a, base + a + 1, base + b2, base + b2, base + a + 1, base + b2 + 1);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------- trees */
const TREE_LOOK = {
  oak: { trunk: "#5a4634", leaf: ["#4f6a32", "#5d7638", "#46602d", "#66803c"] },
  eucalyptus: { trunk: "#d6ccb8", leaf: ["#7d9574", "#8aa27e", "#71896a"] },
  pine: { trunk: "#a65a3b", leaf: ["#4a6e3a", "#557a40", "#41663a", "#5e8445"] },
  maple: { trunk: "#5b4636", leaf: ["#c9522b", "#de8a2e", "#b13a2a", "#e0b040", "#cf6a32"] },
} as const;

/** Merges scaled, offset low-poly blobs into one crown geometry. */
function blobs(parts: readonly { p: readonly [number, number, number]; s: readonly [number, number, number] }[], detail: number, fine = parts.length) {
  const out: number[] = [];
  for (const [i, { p, s }] of parts.entries()) {
    // The first `fine` lobes at `detail`, the rest coarser (triangle budget).
    const g = new THREE.IcosahedronGeometry(1, i < fine ? detail : 0).toNonIndexed();
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) out.push(a.getX(i) * s[0] + p[0], a.getY(i) * s[1] + p[1], a.getZ(i) * s[2] + p[2]);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}
/** A broad, billowing crown (live oak, maple, eucalyptus when stretched):
 * a wide low dome of clustered lobes, flatter underneath. */
const broadCrown = () =>
  blobs(
    [
      { p: [0, 0.05, 0], s: [0.78, 0.62, 0.78] },
      { p: [0.55, -0.05, 0.15], s: [0.55, 0.45, 0.55] },
      { p: [-0.5, -0.02, -0.25], s: [0.55, 0.47, 0.55] },
      { p: [0.1, -0.08, 0.6], s: [0.52, 0.42, 0.5] },
      { p: [-0.15, 0, -0.62], s: [0.5, 0.44, 0.5] },
      { p: [0.25, 0.42, -0.1], s: [0.5, 0.42, 0.5] },
      { p: [-0.3, 0.35, 0.25], s: [0.45, 0.38, 0.45] },
    ],
    1,
    2,
  );
/** A Korean red pine's crown: irregular, flat cloud-pads of needles at
 * different heights, reaching out to one side from a crooked trunk. */
const pineCrown = () => {
  // Each pad is two overlapping flattened lobes, so it reads as a cloud of
  // needles rather than a plate.
  const pads: [number, number, number, number][] = [
    [0.25, 0.85, 0.1, 0.5],
    [-0.45, 0.45, 0.25, 0.58],
    [0.55, 0.2, -0.3, 0.64],
    [-0.2, -0.15, -0.35, 0.6],
    [0.15, -0.5, 0.3, 0.8],
    [-0.7, -0.35, 0.05, 0.42],
  ];
  const parts: { p: readonly [number, number, number]; s: readonly [number, number, number] }[] = [];
  pads.forEach(([x, y, z, r], i) => {
    parts.push({ p: [x, y, z], s: [r, r * 0.3, r * 0.85] });
    parts.push({ p: [x + r * 0.45 * (i % 2 ? 1 : -1), y + r * 0.08, z + r * 0.3], s: [r * 0.62, r * 0.26, r * 0.55] });
  });
  return blobs(parts, 1, 0);
};

/** A crooked pine trunk, height 1 (instances scale it uniformly): three
 * leaning segments and two bare limbs reaching for the pads. */
function pineTrunk() {
  const pts: [number, number, number][] = [
    [0, 0, 0],
    [0.09, 0.32, 0.02],
    [-0.04, 0.62, -0.03],
    [0.1, 1, 0.02],
  ];
  const limbs: [[number, number, number], [number, number, number]][] = [
    [
      [-0.04, 0.62, -0.03],
      [-0.22, 0.78, 0.12],
    ],
    [
      [0.02, 0.45, 0],
      [0.25, 0.6, -0.12],
    ],
  ];
  const out: number[] = [];
  const seg = (a: [number, number, number], b: [number, number, number], r0: number, r1: number) => {
    const va = new THREE.Vector3(...a),
      vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const g = new THREE.CylinderGeometry(r1, r0, len, 6).translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    g.applyQuaternion(q).translate(a[0], a[1], a[2]);
    const n = g.toNonIndexed();
    out.push(...(n.attributes.position.array as Float32Array));
    g.dispose();
    n.dispose();
  };
  for (let i = 0; i + 1 < pts.length; i++) seg(pts[i], pts[i + 1], 0.05 - i * 0.01, 0.04 - i * 0.01);
  for (const [a, b] of limbs) seg(a, b, 0.022, 0.012);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

export const TREE_CAP: Record<Tier, number> = { high: 320, medium: 200, low: 110 };
export const TUFT_CAP: Record<Tier, number> = { high: 1500, medium: 500, low: 0 };
const SHRUB_COLORS: Record<CourseId, readonly string[]> = {
  stanford: ["#e7a7b8", "#f1ede2", "#e8c64c", "#9fbf5e", "#c98fc4"],
  korea: ["#e46a95", "#f3d0dd", "#d9455f", "#f1ede2", "#b986d1"],
};

function Trees({ hole, course, tier }: { hole: Hole; course: CourseId; tier: Tier }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const pineTrunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const pines = useRef<THREE.InstancedMesh>(null);
  const crown = useMemo(broadCrown, []);
  const pine = useMemo(pineCrown, []);
  const crooked = useMemo(pineTrunk, []);
  useEffect(() => () => crooked.dispose(), [crooked]);
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.6, 1, 1, 6).translate(0, 0.5, 0), []);
  useEffect(
    () => () => {
      crown.dispose();
      pine.dispose();
      trunk.dispose();
    },
    [crown, pine, trunk],
  );
  const all = useMemo(() => treesOf(hole), [hole]);
  // Nearest the line first, so a lower tier keeps the trees that matter.
  const shown = useMemo(() => {
    const cap = TREE_CAP[tier];
    if (all.length <= cap) return all;
    return [...all].sort((a, b) => Math.abs(stationOf(hole, a.x, a.z).d) - Math.abs(stationOf(hole, b.x, b.z).d)).slice(0, cap);
  }, [all, hole, tier]);
  // Flowering shrubs round each tee and behind the green (scenery only).
  const shrubs = useMemo(() => {
    const out: { x: number; z: number; s: number; c: string }[] = [];
    const colors = SHRUB_COLORS[course];
    let k = hole.base.seed * 31;
    const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (const t of teeBoxes(hole)) {
      for (let i = 0; i < 9; i++) {
        const side = i % 2 ? 1 : -1;
        const a = -10 - rnd() * 6,
          b = side * (6 + rnd() * 5);
        out.push({ x: t.x + t.ux * a - t.uz * b, z: t.z + t.uz * a + t.ux * b, s: 0.7 + rnd() * 0.7, c: colors[Math.floor(rnd() * colors.length)] });
      }
    }
    const g = hole.green;
    const n = hole.line.length;
    const [ax, az] = hole.line[n - 2];
    const dx = g.x - ax,
      dz = g.z - az;
    const l = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < 12; i++) {
      const ang = (rnd() - 0.5) * 2.4;
      const r = Math.max(g.rx, g.rz) + g.fringe + 9 + rnd() * 8;
      const ux = dx / l,
        uz = dz / l;
      const x = g.x + (ux * Math.cos(ang) - uz * Math.sin(ang)) * r,
        z = g.z + (uz * Math.cos(ang) + ux * Math.sin(ang)) * r;
      const surf = surfaceAt(hole, x, z);
      if (surf !== "rough" && surf !== "deep" && surf !== "ob") continue;
      out.push({ x, z, s: 0.8 + rnd() * 0.8, c: colors[Math.floor(rnd() * colors.length)] });
    }
    return out;
  }, [hole, course]);
  useLayoutEffect(() => {
    const t = trunks.current,
      pt = pineTrunks.current,
      c = crowns.current,
      pc = pines.current;
    if (!t || !c || !pc || !pt) return;
    const m = new THREE.Object3D();
    let nc = 0,
      np = 0,
      nt = 0,
      npt = 0;
    shown.forEach((tr) => {
      const look = TREE_LOOK[tr.species];
      const yaw = tr.tint * 6.28;
      const leaf = col.set(look.leaf[Math.floor(tr.tint * 97) % look.leaf.length]).offsetHSL(0, 0, (tr.tint - 0.5) * 0.08);
      if (tr.species === "pine") {
        // Crooked trunk to the crown; the crown sits where the trunk ends.
        const hgt = tr.cy + tr.cry * 0.3;
        m.position.set(tr.x, tr.y - 0.2, tr.z);
        m.rotation.set(0, yaw, 0);
        m.scale.setScalar(hgt);
        m.updateMatrix();
        pt.setMatrixAt(npt, m.matrix);
        pt.setColorAt(npt++, tmp.set(look.trunk));
        m.position.set(tr.x + Math.cos(yaw) * 0.1 * hgt, tr.y + tr.cy, tr.z - Math.sin(yaw) * 0.1 * hgt);
        m.scale.set(tr.crx * 1.15, tr.cry * 1.1, tr.crx * 1.15);
        m.updateMatrix();
        pc.setMatrixAt(np, m.matrix);
        pc.setColorAt(np++, leaf);
        return;
      }
      const oak = tr.species === "oak";
      m.position.set(tr.x, tr.y - 0.2, tr.z);
      m.rotation.set(0, yaw, 0);
      m.scale.set(tr.trunkR * (oak ? 1.3 : 1), tr.cy + 0.2, tr.trunkR * (oak ? 1.3 : 1));
      m.updateMatrix();
      t.setMatrixAt(nt, m.matrix);
      t.setColorAt(nt++, tmp.set(look.trunk));
      m.position.set(tr.x, tr.y + tr.cy, tr.z);
      const tall = tr.species === "eucalyptus";
      m.scale.set(tr.crx * (tall ? 0.8 : 1.1), tr.cry * (tall ? 1.35 : oak ? 1.4 : 1.15), tr.crx * (tall ? 0.8 : 1.1));
      m.updateMatrix();
      c.setMatrixAt(nc, m.matrix);
      c.setColorAt(nc++, leaf);
    });
    for (const sh of shrubs) {
      m.position.set(sh.x, heightAt(hole, sh.x, sh.z) + 0.45 * sh.s, sh.z);
      m.rotation.set(0, sh.x, 0);
      m.scale.set(1.1 * sh.s, 0.75 * sh.s, 1.1 * sh.s);
      m.updateMatrix();
      c.setMatrixAt(nc, m.matrix);
      c.setColorAt(nc++, col.set(sh.c));
    }
    t.count = nt;
    pt.count = npt;
    c.count = nc;
    pc.count = np;
    for (const mesh of [t, pt, c, pc]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [shown, shrubs, hole]);
  const n = Math.max(1, shown.length);
  const nc = n + shrubs.length;
  return (
    <group>
      <instancedMesh key={`t${n}`} ref={trunks} args={[trunk, undefined, n]} castShadow={tier !== "low"} receiveShadow>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh key={`c${nc}`} ref={crowns} args={[crown, undefined, nc]} castShadow={tier === "high"} receiveShadow>
        <meshStandardMaterial roughness={0.88} />
      </instancedMesh>
      <instancedMesh key={`pt${n}`} ref={pineTrunks} args={[crooked, undefined, n]} castShadow={tier !== "low"} receiveShadow>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh key={`p${n}`} ref={pines} args={[pine, undefined, n]} castShadow={tier === "high"} receiveShadow>
        <meshStandardMaterial roughness={0.88} />
      </instancedMesh>
    </group>
  );
}

/** Grass tufts: clumps of fanned blades, densest along the fairway edges
 * and thinning out into the long grass (none on low). */
function Tufts({ hole, course, tier }: { hole: Hole; course: CourseId; tier: Tier }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cap = TUFT_CAP[tier];
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      // Open blades (no base caps: never seen, half the triangles).
      const g = new THREE.ConeGeometry(0.05, 0.42 - (k % 2) * 0.1, 3, 1, true).translate(0, 0.18, 0);
      g.rotateZ((k - 1.5) * 0.32);
      g.rotateY(k * 1.57);
      g.translate(Math.sin(k * 2.4) * 0.05, 0, Math.cos(k * 2.4) * 0.05);
      parts.push(g.toNonIndexed());
    }
    const pos: number[] = [];
    for (const g of parts) {
      pos.push(...(g.attributes.position.array as Float32Array));
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.computeVertexNormals();
    return out;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || !cap) return;
    const b = holeBounds(hole, 8);
    const m = new THREE.Object3D();
    let n = 0;
    let seed = hole.base.seed * 977 + 3;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let tries = 0; tries < cap * 12 && n < cap; tries++) {
      const x = b.minX + rnd() * (b.maxX - b.minX),
        z = b.minZ + rnd() * (b.maxZ - b.minZ);
      const s = surfaceAt(hole, x, z);
      if (s !== "rough" && s !== "deep" && s !== "ob" && s !== "firstCut") continue;
      const st = stationOf(hole, x, z);
      const hw = fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1);
      const edge = Math.abs(st.d) - (hw > 0 ? hw + hole.firstCut : 3);
      // Reeds along the shore; otherwise a fringe of tufts where the mown
      // grass meets the rough, sparse further out.
      const shore = nearWater(hole, x, z);
      const reed = shore > 0 && shore < 3;
      if (!reed) {
        // No fairway here (a par 3's carry): keep the line itself clean.
        if (hw <= 0 && Math.abs(st.d) < 14) continue;
        if (edge < 0.4 || edge > 14) continue;
        if (rnd() > Math.exp(-edge / 3.5) * 0.85 + 0.03) continue;
      }
      const k = rnd();
      m.position.set(x, heightAt(hole, x, z) - 0.03, z);
      m.rotation.set((k - 0.5) * 0.25, k * 6.3, (rnd() - 0.5) * 0.25);
      const sz = 0.7 + rnd() * 0.6;
      m.scale.set(sz, sz, sz);
      m.updateMatrix();
      mesh.setMatrixAt(n, m.matrix);
      if (reed) col.set(course === "korea" ? "#4f7d3e" : "#6f8a3e").offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
      else groundColor(hole, course, x, z, col).offsetHSL((rnd() - 0.5) * 0.03, 0.02, 0.03 + (rnd() - 0.4) * 0.06);
      if (reed) m.scale.multiplyScalar(1.8);
      m.updateMatrix();
      mesh.setMatrixAt(n, m.matrix);
      mesh.setColorAt(n, col);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [hole, course, cap]);
  if (!cap) return null;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, cap]}>
      <meshStandardMaterial roughness={0.95} />
    </instancedMesh>
  );
}

/** Stone walls (Korea), OB stakes, tee markers: static, baked into one batch. */
function Props({ hole, course }: { hole: Hole; course: CourseId }) {
  const items = useMemo(() => {
    const walls: { p: [number, number, number]; s: [number, number, number]; r: number; c: string }[] = [];
    for (const w of hole.walls)
      for (let i = 0; i + 1 < w.pts.length; i++) {
        const [ax, az] = w.pts[i],
          [bx, bz] = w.pts[i + 1];
        const l = Math.hypot(bx - ax, bz - az);
        const yaw = Math.atan2(bx - ax, bz - az);
        for (let d = 0.6; d < l; d += 1.3) {
          const x = ax + ((bx - ax) * d) / l,
            z = az + ((bz - az) * d) / l;
          const y = heightAt(hole, x, z);
          for (let k = 0; k * 0.55 < w.h; k++)
            walls.push({ p: [x + Math.sin(k * 7.1 + d) * 0.1, y + 0.28 + k * 0.55, z], s: [0.55, 0.52, 1.2 + Math.sin(d * 3 + k) * 0.15], r: yaw, c: (k + Math.round(d)) % 3 ? "#9c968a" : "#8a857a" });
        }
      }
    const stakes: [number, number, number][] = [];
    const red: [number, number, number][] = [];
    const n = Math.ceil((Math.abs(hole.line[hole.line.length - 1][1]) + 30) / 22);
    for (const side of [-1, 1] as const) {
      const kind = side < 0 ? hole.sides.left : hole.sides.right;
      if (kind !== "ob" && kind !== "cliff") continue;
      for (let i = 0; i < n; i++) {
        // March along the line at the bounds offset.
        const s = -8 + i * 22;
        const p = pointOnLine(hole, s, side * (hole.bounds + 0.5));
        if (!p) continue;
        stakes.push([p[0], heightAt(hole, p[0], p[1]), p[1]]);
      }
    }
    for (const pen of [...hole.penalty, ...hole.water])
      pen.pts.forEach(([x, z], i) => {
        if (i % 2) return;
        red.push([x, heightAt(hole, x, z), z]);
      });
    const tees = teeBoxes(hole).map((t, i) => ({ t, color: i ? "#e9e3d2" : course === "korea" ? "#3b6db0" : "#c8463a" }));
    // Tee furniture beside the first tee: bench, ball washer, hole sign.
    const t0 = teeBoxes(hole)[0];
    const at = (a: number, b: number): [number, number, number] => {
      const x = t0.x + t0.ux * a - t0.uz * b,
        z = t0.z + t0.uz * a + t0.ux * b;
      return [x, heightAt(hole, x, z), z];
    };
    const yaw = Math.atan2(t0.ux, t0.uz);
    const furniture = { bench: at(-3, -6.2), washer: at(-0.5, -5.4), sign: at(-6, 5.6), yaw };
    // A clubhouse behind the first and last tees' views.
    const house = hole.id.endsWith("1") || hole.id.endsWith("6") ? at(-44, -26) : null;
    // Korea: stone lanterns by the tee and the green, floodlight masts down
    // both sides (night golf), the waterfall at Lantern, the pagoda at Pagoda.
    const ground = (x: number, z: number): [number, number, number] => [x, heightAt(hole, x, z), z];
    const lanterns: [number, number, number][] = [];
    const masts: { p: [number, number, number]; yaw: number }[] = [];
    let fall: [number, number, number] | null = null;
    let shrine: [number, number, number] | null = null;
    if (course === "korea") {
      lanterns.push(at(2, 7), at(2, -7));
      const g = hole.green;
      lanterns.push(ground(g.x + g.rx + 7, g.z), ground(g.x - g.rx - 7, g.z + 3));
      const L = Math.hypot(...hole.line[hole.line.length - 1]);
      for (let s = 40; s < L + 20; s += 85)
        for (const side of [-1, 1]) {
          const p = pointOnLine(hole, s, side * (hole.bounds + 3));
          if (p) masts.push({ p: ground(p[0], p[1]), yaw: Math.atan2(-side, 0) });
        }
      if (hole.id === "k2") fall = ground(-36, -76);
      if (hole.id === "k5") shrine = ground(4, -196);
    }
    return { walls, stakes, red, tees, furniture, house, lanterns, masts, fall, shrine };
  }, [hole, course]);
  return (
    <StaticBatch id={`golf-${hole.id}`}>
      {items.walls.map((w, i) => (
        <Box key={`w${i}`} p={w.p} s={w.s} r={[0, w.r, 0]} c={w.c} />
      ))}
      {items.stakes.map((p, i) => (
        <Cylinder key={`s${i}`} p={[p[0], p[1] + 0.5, p[2]]} s={[0.08, 1, 0.08]} c="#f4f1e8" />
      ))}
      {items.red.map((p, i) => (
        <Cylinder key={`r${i}`} p={[p[0], p[1] + 0.5, p[2]]} s={[0.08, 1, 0.08]} c="#c8463a" />
      ))}
      {items.tees.map(({ t, color }, i) =>
        [-1, 1].map((side) => {
          const x = t.x - t.uz * side * 2.6 + t.ux * 1.5,
            z = t.z + t.ux * side * 2.6 + t.uz * 1.5;
          return <Ball key={`m${i}${side}`} p={[x, heightAt(hole, x, z) + 0.13, z]} s={[0.16, 0.13, 0.16]} c={color} />;
        }),
      )}
      <group position={items.furniture.bench} rotation={[0, items.furniture.yaw + Math.PI / 2, 0]}>
        <Box p={[0, 0.45, 0]} s={[1.8, 0.08, 0.45]} c="#8a6a48" />
        <Box p={[0, 0.75, -0.2]} s={[1.8, 0.4, 0.06]} c="#8a6a48" />
        <Box p={[-0.8, 0.22, 0]} s={[0.08, 0.45, 0.4]} c="#3e3a34" />
        <Box p={[0.8, 0.22, 0]} s={[0.08, 0.45, 0.4]} c="#3e3a34" />
      </group>
      <group position={items.furniture.washer}>
        <Cylinder p={[0, 0.5, 0]} s={[0.06, 1, 0.06]} c="#3b4a3a" />
        <Box p={[0, 1.05, 0]} s={[0.22, 0.3, 0.16]} c={course === "korea" ? "#3b6db0" : "#c8463a"} />
      </group>
      <group position={items.furniture.sign} rotation={[0, items.furniture.yaw, 0]}>
        <Cylinder p={[-0.35, 0.55, 0]} s={[0.06, 1.1, 0.06]} c="#5a4634" />
        <Cylinder p={[0.35, 0.55, 0]} s={[0.06, 1.1, 0.06]} c="#5a4634" />
        <Box p={[0, 1.15, 0]} s={[1, 0.6, 0.08]} c={course === "korea" ? "#2f3b44" : "#3b4d33"} />
        <Box p={[0, 1.15, 0.05]} s={[0.8, 0.42, 0.02]} c="#efe6cf" />
      </group>
      {items.lanterns.map((p, i) => (
        <group key={`l${i}`} position={p}>
          <Box p={[0, 0.25, 0]} s={[0.7, 0.5, 0.7]} c="#9a978f" />
          <Cylinder p={[0, 0.8, 0]} s={[0.22, 0.7, 0.22]} c="#a3a097" />
          <Box p={[0, 1.35, 0]} s={[0.6, 0.45, 0.6]} c="#8f8c84" />
          <Box p={[0, 1.35, 0]} s={[0.3, 0.25, 0.62]} c="#f3d88a" />
          <Box p={[0, 1.7, 0]} s={[0.95, 0.18, 0.95]} c="#85827a" />
          <Box p={[0, 1.88, 0]} s={[0.25, 0.2, 0.25]} c="#85827a" />
        </group>
      ))}
      {items.masts.map((m, i) => (
        <group key={`f${i}`} position={m.p}>
          <Cylinder p={[0, 7, 0]} s={[0.22, 14, 0.22]} c="#7d8288" />
          <Box p={[0, 14.2, 0]} s={[1.6, 0.9, 0.5]} c="#dfe3e6" />
        </group>
      ))}
      {items.fall && (
        <group position={items.fall} rotation={[0, 0.5, 0]}>
          {/* A rocky cascade: piled granite with white water falling over it. */}
          {[
            [0, 0.8, 0, 2.6, 1.6, 2.2],
            [-1.6, 1.8, 0.4, 2.2, 1.8, 2],
            [-3, 3, -0.2, 2.4, 2.2, 2.2],
            [-4.4, 4.1, 0.3, 2.2, 2.2, 2],
            [-2.6, 1, 1.9, 1.6, 1.2, 1.4],
            [-4.8, 2, -1.8, 2, 2.4, 1.8],
            [1.4, 0.5, 1.6, 1.4, 0.8, 1.2],
          ].map(([x, y, z, sx, sy, sz], i) => (
            <Ball key={i} p={[x, y, z]} s={[sx, sy, sz]} c={i % 2 ? "#8f8b82" : "#a29d93"} />
          ))}
          {[
            [-3.6, 3.4, 0, 1.1, 2.6],
            [-2.2, 2.2, 0.1, 1.2, 2],
            [-0.8, 1.1, 0.1, 1.4, 1.6],
          ].map(([x, y, z, w, h], i) => (
            <Box key={`w${i}`} p={[x, y, z]} s={[0.22, h, w]} r={[0, 0, -0.35]} c="#eef7f8" />
          ))}
          <Ball p={[0.6, 0.15, 0]} s={[1.6, 0.25, 1.5]} c="#e6f3f5" />
        </group>
      )}
      {items.shrine && (
        <group position={items.shrine}>
          <Box p={[0, 0.6, 0]} s={[12, 1.2, 12]} c="#a19d93" />
          {[0, 1, 2, 3, 4].map((k) => {
            const w = 8 - k * 1.2;
            return (
              <group key={k} position={[0, 2.6 + k * 4.2, 0]}>
                <Box p={[0, 0, 0]} s={[w * 0.6, 3.2, w * 0.6]} c="#9b4a33" />
                <Box p={[0, 1.9, 0]} s={[w, 0.6, w]} c="#4c5055" />
              </group>
            );
          })}
          <Cylinder p={[0, 25, 0]} s={[0.3, 4, 0.3]} c="#c9a54a" />
        </group>
      )}
      {items.house && (
        <group position={items.house} rotation={[0, items.furniture.yaw, 0]}>
          {course === "korea" ? (
            <>
              <Box p={[0, 0.5, 0]} s={[22, 1, 12]} c="#9b968c" />
              <Box p={[0, 3, 0]} s={[18, 4, 9]} c="#efe9dc" />
              {[-8, -4, 0, 4, 8].map((x) => (
                <Box key={x} p={[x, 3, 4.6]} s={[0.4, 4, 0.4]} c="#5a3a28" />
              ))}
              <Box p={[0, 5.4, 0]} s={[23, 0.6, 13]} c="#4a4f55" />
              <Box p={[0, 6.4, 0]} s={[16, 1.4, 7]} c="#565b61" />
              <Box p={[0, 7.3, 0]} s={[17, 0.3, 1.2]} c="#3f4449" />
            </>
          ) : (
            <>
              <Box p={[0, 3, 0]} s={[24, 6, 11]} c="#d9c39b" />
              {[-9, -4.5, 0, 4.5, 9].map((x) => (
                <Box key={x} p={[x, 2, 5.6]} s={[2.4, 3.2, 0.3]} c="#5f6d54" />
              ))}
              <Box p={[0, 6.6, 0]} s={[26, 1.2, 13]} c="#b75a3c" />
              <Box p={[0, 7.8, 0]} s={[20, 1.2, 8]} c="#b0533a" />
              <Box p={[9, 9.5, 0]} s={[3.5, 4, 3.5]} c="#d4bd94" />
              <Box p={[9, 11.8, 0]} s={[4.2, 0.8, 4.2]} c="#b0533a" />
            </>
          )}
        </group>
      )}
    </StaticBatch>
  );
}

/** A point at station s and lateral offset d along the hole's line. */
export function pointOnLine(hole: Hole, s: number, d: number): [number, number] | null {
  let acc = 0;
  for (let i = 0; i + 1 < hole.line.length; i++) {
    const [ax, az] = hole.line[i],
      [bx, bz] = hole.line[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    const last = i + 2 === hole.line.length;
    if (s <= acc + l || last) {
      const u = (s - acc) / l;
      if (last && u > 1.1) return null;
      const dx = (bx - ax) / l,
        dz = (bz - az) / l;
      return [ax + (bx - ax) * u - dz * d, az + (bz - az) * u + dx * d];
    }
    acc += l;
  }
  return null;
}

/** Lamp heads that read as lit at dusk: one instanced basic mesh (a
 * program the rooms link), no real lights. */
function Glow({ hole, course }: { hole: Hole; course: CourseId }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    if (course !== "korea") return [] as [number, number, number, number][];
    const out: [number, number, number, number][] = [];
    const L = Math.hypot(...hole.line[hole.line.length - 1]);
    for (let s = 40; s < L + 20; s += 85)
      for (const side of [-1, 1]) {
        const p = pointOnLine(hole, s, side * (hole.bounds + 3));
        if (p) out.push([p[0], heightAt(hole, p[0], p[1]) + 14.2, p[1], 1]);
      }
    const t = teeBoxes(hole)[0];
    for (const b of [7, -7]) {
      const x = t.x + t.ux * 2 - t.uz * b,
        z = t.z + t.uz * 2 + t.ux * b;
      out.push([x, heightAt(hole, x, z) + 1.35, z, 0.3]);
    }
    const g = hole.green;
    for (const [x, z] of [
      [g.x + g.rx + 7, g.z],
      [g.x - g.rx - 7, g.z + 3],
    ])
      out.push([x, heightAt(hole, x, z) + 1.35, z, 0.3]);
    return out;
  }, [hole, course]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    spots.forEach(([x, y, z, k], i) => {
      o.position.set(x, y, z);
      o.scale.set(k === 1 ? 1.5 : 0.32, k === 1 ? 0.75 : 0.22, k === 1 ? 0.55 : 0.33);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = spots.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [spots]);
  if (!spots.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, spots.length)]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#fff2c4" toneMapped={false} />
    </instancedMesh>
  );
}

export function GolfHole({ hole, course, tier }: { hole: Hole; course: CourseId; tier: Tier }) {
  const material = useMemo(() => sculptedMaterial({ vertexColors: true, roughness: 0.96 }, "ground"), []);
  const detailMaterial = useMemo(() => {
    const m = sculptedMaterial({ vertexColors: true, roughness: 0.9 }, "ground");
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
    return m;
  }, []);
  const apronMaterial = useMemo(() => sculptedMaterial({ color: PALETTES[course].deep, roughness: 1 }, "ground"), [course]);
  const terrain = useMemo(() => buildTerrain(hole, course, CELL[tier]), [hole, course, tier]);
  const detail = useMemo(() => buildDetail(hole, course, false), [hole, course]);
  const greenGeo = useMemo(() => buildDetail(hole, course, true), [hole, course]);
  const greenMaterial = useMemo(() => {
    const m = sculptedMaterial({ vertexColors: true, roughness: 0.55 }, "ground");
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
    return m;
  }, []);
  const water = useMemo(() => buildWater(hole, course), [hole, course]);
  const waterMaterial = useMemo(() => sculptedMaterial({ vertexColors: true, roughness: 0.06 }, "plain"), []);
  const apron = useMemo(() => {
    const b = holeBounds(hole, 0);
    return { y: apronHeight(hole), x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  }, [hole]);
  useEffect(() => () => terrain.dispose(), [terrain]);
  useEffect(() => () => detail.dispose(), [detail]);
  useEffect(() => () => greenGeo.dispose(), [greenGeo]);
  useEffect(() => () => greenMaterial.dispose(), [greenMaterial]);
  useEffect(() => () => water.dispose(), [water]);
  useEffect(() => () => waterMaterial.dispose(), [waterMaterial]);
  useEffect(
    () => () => {
      material.dispose();
      detailMaterial.dispose();
      apronMaterial.dispose();
    },
    [material, detailMaterial, apronMaterial],
  );
  return (
    <group>
      <mesh geometry={terrain} material={material} receiveShadow />
      <mesh geometry={detail} material={detailMaterial} receiveShadow />
      <mesh geometry={greenGeo} material={greenMaterial} receiveShadow />
      <mesh position={[apron.x, apron.y - 0.05, apron.z]} rotation={[-Math.PI / 2, 0, 0]} material={apronMaterial} receiveShadow={false}>
        <circleGeometry args={[1400, 48]} />
      </mesh>
      {hole.water.length > 0 && <mesh geometry={water} material={waterMaterial} receiveShadow />}
      <Trees hole={hole} course={course} tier={tier} />
      <Tufts hole={hole} course={course} tier={tier} />
      <Props hole={hole} course={course} />
      <Glow hole={hole} course={course} />
    </group>
  );
}
