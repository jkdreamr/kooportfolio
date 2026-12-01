import type { WorldId } from "./worlds";
import { solidSourcesInWorld } from "./world";

/**
 * What the walk camera's boom must stay out of, beyond the building
 * footprints and tall props the engine already knows (Game.tsx
 * worldObstacles) and the tree grid: every walk solid with a height, and the
 * roofs you walk under. Built from the walk-solid query, so a solid added to
 * core/world (a barrel, a gate post) blocks the boom too. Pure.
 *
 * A box is [cx, cz, halfX, halfZ, topY, bottomY], padded by CAMERA_PAD.
 */
export type CameraBox = readonly [number, number, number, number, number, number];
/** The lens's radius: kept clear of every solid on every side. */
export const CAMERA_PAD = 0.35;
/** Under a roof the lens may come this close to its underside (the near
 * plane is 0.3, so at worst the roof's edge is clipped), leaving room for a
 * level boom under a low arch (Sungnyemun's crown is 1.85). */
const OVERHEAD_UNDER_PAD = 0.1;
/** A footprint this thin (largest half-size) is a post, a trunk, a barrel. */
const THIN = 0.45;
const THIN_TOP = 2.4;
const THIN_PAD = 0.05;
/** Low things the lens passes over: they never pull the camera in. */
const LOW = 1.1;
/** Unknown sources: tall unless the solid carries its own top as a 5th value. */
export const CAMERA_DEFAULT_TOP = 3;

type Solid = readonly number[];
/** Top (y) per walk-solid source; a function sees the solid and its index in
 * the source; null: not a camera solid (handled elsewhere). */
export const CAMERA_HEIGHTS: Record<string, number | null | ((s: Solid, i: number) => number | null)> = {
  // Per world (core/world): [pond or bulletin, bulletin or fountain, the
  // airport terminal]; the pond and fountain are low, the bulletin is a
  // FLIGHT_OBSTACLE with its real height, the terminal a building.
  shared: (_, i) => (i === 2 ? 7 : LOW),
  // Trees: trunks and crowns are the tree grid's.
  forest: null,
  koreaParkTrees: null,
  // Building footprints: worldObstacles, up to each roof.
  doors: null,
  gardens: LOW,
  homeGardens: (s) => (Math.max(s[2], s[3]) <= THIN ? THIN_TOP : LOW),
  // campusDistrictBuildings first (Hoover Tower is index 6), the fountain,
  // then pillars, palms, posts (thin) and low tables, beds and benches.
  campus: (s, i) => (i === 6 ? 16 : i < 10 ? 7 : i === 10 ? 1.6 : Math.max(s[2], s[3]) <= THIN ? THIN_TOP : 1.4),
  photoBooth: 2.6,
  koreaWater: null,
  koreaBridgeRails: LOW,
  koreaPark: 2.2,
  koreaLandmarks: 8,
  koreaSights: 5,
  // Home community props: posts stand tall; the picnic table under the
  // pergola, the bikes and the cold frame are low (the lens passes over, so
  // the pergola no longer squeezes the boom); the allotments' trellises are tall.
  homeCommunity: (s) => (Math.max(s[2], s[3]) <= THIN ? 3 : s[2] < 2 && s[3] < 1.5 ? LOW : 3),
  // The golf pavilion's footprint (the hole's land is a floor, not a wall).
  golf: (s) => (s[4] ? null : 4),
  // Barrels, crates, tubs, the rowboat: body height, the lens passes over.
  buildingProps: 1.4,
  // Door slabs, sills, plinths, arcade columns at a building's face.
  buildingFronts: 2.6,
  // Benches, pots, end stones, the rail platform, the terminal's step.
  fittings: 1.4,
};

/** Roofs and lintels you walk under ([cx, cz, halfX, halfZ, topY, bottomY],
 * unpadded). The reading pergola is in FLIGHT_OBSTACLES already. */
export const CAMERA_OVERHEAD: Record<WorldId, readonly CameraBox[]> = {
  home: [],
  korea: [
    // Sungnyemun's arch (KoreaHeritage: crown 1.85, gatehouse roof ~5).
    [-38, 12, 1.7, 0.9, 5.2, 1.85],
    // Market stall canopies (CommunityScenery: valance down to ~3.0).
    ...[21, 32, 43].map((x) => [x, -19.6, 5, 3.6, 4.3, 2.95] as const),
  ],
  stanford: [
    // Main Quad arcades (CampusDistrictArt roofs at local ±11.7 and the
    // cross arcades at z 5.3; arches from ~2.1 local × 0.85 scale).
    [12.28, 51.07, 1.52, 8.45, 3.4, 1.8],
    [27.72, 51.07, 1.52, 8.45, 3.4, 1.8],
    [15.25, 42.56, 3.43, 1.04, 3.4, 1.8],
    [24.75, 42.56, 3.43, 1.04, 3.4, 1.8],
  ],
};

export function cameraTopFor(source: string, solid: Solid, index: number) {
  const rule = CAMERA_HEIGHTS[source];
  if (rule === undefined)
    return typeof solid[4] === "number"
      ? solid[4]
      : Math.max(solid[2], solid[3]) <= THIN
        ? THIN_TOP
        : CAMERA_DEFAULT_TOP;
  return typeof rule === "function" ? rule(solid, index) : rule;
}

/** Every camera box of a world, padded. Not for per-frame use. */
export function cameraSolidsFor(world: WorldId): CameraBox[] {
  const out: CameraBox[] = [];
  const seen: Record<string, number> = {};
  for (const { source, solid } of solidSourcesInWorld(world)) {
    const index = (seen[source] = (seen[source] ?? -1) + 1);
    const top = cameraTopFor(source, solid, index);
    if (top === null) continue;
    // Posts get a thinner pad (the near plane clips a post the lens
    // brushes); low things none on top, so the lens passes just over them.
    const pad = Math.max(solid[2], solid[3]) <= THIN ? THIN_PAD : CAMERA_PAD;
    out.push([solid[0], solid[1], solid[2] + pad, solid[3] + pad, top <= 1.6 ? top : top + pad, -Infinity]);
  }
  for (const [cx, cz, hx, hz, top, bottom] of CAMERA_OVERHEAD[world])
    out.push([cx, cz, hx + CAMERA_PAD, hz + CAMERA_PAD, top + CAMERA_PAD, bottom - OVERHEAD_UNDER_PAD]);
  return out;
}

/** Boxes binned into a uniform grid; queried without allocation. */
export interface BoxGrid {
  cell: number;
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  start: Int32Array;
  items: Int32Array;
  /** cx, cz, hx, hz, top, bottom per box. */
  data: Float32Array;
}
export function buildBoxGrid(boxes: readonly CameraBox[], cell = 4): BoxGrid {
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  for (const [x, z, hx, hz] of boxes) {
    minX = Math.min(minX, x - hx);
    minZ = Math.min(minZ, z - hz);
    maxX = Math.max(maxX, x + hx);
    maxZ = Math.max(maxZ, z + hz);
  }
  if (!boxes.length) minX = minZ = maxX = maxZ = 0;
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell)),
    rows = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const span = ([x, z, hx, hz]: CameraBox) =>
    [
      Math.max(0, Math.floor((x - hx - minX) / cell)),
      Math.min(cols - 1, Math.floor((x + hx - minX) / cell)),
      Math.max(0, Math.floor((z - hz - minZ) / cell)),
      Math.min(rows - 1, Math.floor((z + hz - minZ) / cell)),
    ] as const;
  const start = new Int32Array(cols * rows + 1);
  for (const box of boxes) {
    const [c0, c1, r0, r1] = span(box);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) start[r * cols + c + 1]++;
  }
  for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
  const items = new Int32Array(start[start.length - 1]);
  const fill = start.slice(0, -1);
  const data = new Float32Array(boxes.length * 6);
  boxes.forEach((box, i) => {
    data.set(box.map((v) => Math.max(-1e6, v)), i * 6);
    const [c0, c1, r0, r1] = span(box);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) items[fill[r * cols + c]++] = i;
  });
  return { cell, minX, minZ, cols, rows, start, items, data };
}
export function boxGridBlocked(grid: BoxGrid, x: number, z: number, y: number) {
  const col = Math.floor((x - grid.minX) / grid.cell),
    row = Math.floor((z - grid.minZ) / grid.cell);
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return false;
  const cellIndex = row * grid.cols + col,
    { data, items } = grid;
  for (let i = grid.start[cellIndex]; i < grid.start[cellIndex + 1]; i++) {
    const o = items[i] * 6;
    if (
      y < data[o + 4] &&
      y > data[o + 5] &&
      Math.abs(x - data[o]) < data[o + 2] &&
      Math.abs(z - data[o + 1]) < data[o + 3]
    )
      return true;
  }
  return false;
}
