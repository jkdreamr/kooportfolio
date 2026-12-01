/**
 * Geometry of an island's signature hole (world/golfHole.ts), in the shared
 * bake material's vertex format (sqrt-encoded colour; roughness, metalness
 * and surface kind per vertex), so it draws on programs the hub already has:
 *
 * - `fieldGeometry`: a field's sculpted ground, a smooth-shaded grid of the
 *   height function, coloured by turf with the hollows shaded;
 * - `rockGeometry`: flat-shaded, the headland's rock in the island's own
 *   strata, the neck's arch, the tee box and the cart path;
 * - `fallGeometry`: the pond's spill, a ribbon for the underside's falls.
 */
import * as THREE from "three";
import { hash01, undersideSpec } from "../core/islandUnderside";
import { GOLF_HOLES, TEE, WATER, blobLoop, blobRho, fieldAt, fieldOutline, spillOf, toWorld, type Blob, type Field, type GolfWorld, type Zone } from "./golfHole";

type V3 = [number, number, number];
type P2 = readonly [number, number];
type Rgb = readonly [number, number, number];
/** Roughness, metalness, surface kind byte / 255 (Surface.ts kinds). */
type Finish = readonly [number, number, number];

/** The drawn lawn's height over the walk floor. */
export const LAWN_Y = 0.15;
const TURF: Finish = [0.86, 0, 0];
const GREEN: Finish = [0.48, 0, 0];
const SAND: Finish = [0.96, 0, 0];
const ROCK: Finish = [0.92, 0, 0];
const WET: Finish = [0.05, 0, 0];
const PATH: Finish = [0.9, 0, 0];

/** Per-island turf, in the island's own lawn key. */
export const HOLE_LOOK = {
  stanford: { rough: "#5f9c43", fringe: "#6bb24a", collar: "#7fc956", green: ["#93dc62", "#b6ef86"], sand: "#f4e8c8", path: "#dccfae", flag: "#ff4a3a", accent: "#8c2a24" },
  korea: { rough: "#559b46", fringe: "#62b04c", collar: "#79c95a", green: ["#96e066", "#bcf38e"], sand: "#f1ead6", path: "#cfc9bb", flag: "#ff4a3a", accent: "#2f4f7a" },
  home: { rough: "#648f4c", fringe: "#6fa851", collar: "#82c05a", green: ["#93d564", "#b7ea8a"], sand: "#f2e6c4", path: "#d6c49c", flag: "#ffd23f", accent: "#b5553c" },
} as const;
type Look = (typeof HOLE_LOOK)[GolfWorld];

const srgb = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Linear rgb of a hex. */
function linear(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [srgb(((n >> 16) & 255) / 255), srgb(((n >> 8) & 255) / 255), srgb((n & 255) / 255)];
}
/** Bake colour (sqrt of linear) of a hex, scaled by `k`. */
const tone = (hex: string, k = 1): Rgb => linear(hex).map((c) => Math.sqrt(Math.min(1, c * k))) as unknown as Rgb;

const geometry = (p: number[], c: number[], rm: number[], index?: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute("bakeRM", new THREE.Float32BufferAttribute(rm, 3));
  if (index) g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
};

/** A field's ground: a grid of `fieldAt`, its edge pulled onto the outline. */
export function fieldGeometry(world: GolfWorld, f: Field, cell: number) {
  const look = HOLE_LOOK[world];
  const stone = undersideSpec(world).strata[0];
  const n = f.neck;
  const a0 = -f.ra * 1.2,
    b0 = n ? n.from : -f.rb * 1.2;
  const na = Math.ceil((f.ra * 2.4) / cell),
    nb = Math.ceil((f.rb * 1.2 - b0) / cell);
  const p: number[] = [],
    c: number[] = [],
    rm: number[] = [],
    index: number[] = [];
  const id = new Int32Array((na + 1) * (nb + 1)).fill(-1);
  const real = new Uint8Array((na + 1) * (nb + 1));
  const hues: Record<Zone, Rgb> = {
    rough: linear(look.rough),
    rim: linear(look.rough).map((v) => v * 0.8) as unknown as Rgb,
    fringe: linear(look.fringe),
    collar: linear(look.collar),
    green: linear(look.green[0]),
    sand: linear(look.sand),
    water: linear("#3fa9bb"),
    bank: linear(stone),
    path: linear(look.path),
  };
  const light = linear(look.green[1]);
  const edges: [Blob, number][] = [...f.traps.map((t): [Blob, number] => [t, 0.985]), ...(f.pond ? [[f.pond, 0.9] as [Blob, number], [f.pond, 1.14] as [Blob, number]] : []), [f.green, 1.002], [f.green, 1.24]];
  for (let j = 0; j <= nb; j++)
    for (let i = 0; i <= na; i++) {
      let a = a0 + i * cell,
        b = b0 + j * cell;
      let g = fieldAt(f, a, b);
      if (g) {
        real[j * (na + 1) + i] = 1;
        // Pull the grid onto the turf's edges: crisp sand, a clean green.
        for (const [blob, at] of edges) {
          const r = blobRho(blob, a, b);
          if (r < 0.05 || Math.abs(r - at) * Math.min(blob[2], blob[3]) > cell * 0.55) continue;
          a = blob[0] + ((a - blob[0]) * at) / r;
          b = blob[1] + ((b - blob[1]) * at) / r;
          g = fieldAt(f, a, b) ?? g;
          break;
        }
      } else {
        // Off the field: onto the neck's edge, or in along the ray to the rim.
        if (n && b < -f.rb * 0.5 && Math.abs(a - n.a) < n.half + cell * 1.5) a = n.a + Math.sign(a - n.a) * n.half;
        else {
          let lo = 0,
            hi = 1;
          for (let k = 0; k < 14; k++) {
            const mid = (lo + hi) / 2;
            if (fieldAt(f, a * mid, b * mid)) lo = mid;
            else hi = mid;
          }
          a *= lo;
          b *= lo;
        }
        g = fieldAt(f, a, b);
        if (!g) continue;
      }
      // Hollows shaded, crests lit: the height reads from far off.
      let around = 0;
      for (const [da, db] of [
        [0.9, 0],
        [-0.9, 0],
        [0, 0.9],
        [0, -0.9],
      ])
        around += fieldAt(f, a + da, b + db)?.h ?? g.h;
      let shade = Math.max(0.66, Math.min(1.14, 1 + (g.h - around / 4) * 1.5));
      let rgb = hues[g.zone];
      if (g.zone === "green" && Math.floor(((a + b) * Math.SQRT1_2) / 0.95) & 1) rgb = light;
      if (g.zone === "rough" || g.zone === "rim") shade *= 0.95 + 0.1 * hash01(i, j, f.seed);
      if (g.zone === "sand") shade = 0.9 + (shade - 1) * 0.5 + 0.06 * (Math.floor(Math.hypot(a, b) / 0.5) & 1);
      if (g.zone === "water") shade = 1;
      const [x, z] = toWorld(f, a, b);
      id[j * (na + 1) + i] = p.length / 3;
      p.push(x, LAWN_Y + g.h + (g.zone === "water" ? 0 : 0.012), z);
      c.push(...rgb.map((v) => Math.sqrt(Math.min(1, v * shade))));
      rm.push(...(g.zone === "green" ? GREEN : g.zone === "sand" ? SAND : g.zone === "water" ? WET : g.zone === "path" ? PATH : TURF));
    }
  for (let j = 0; j < nb; j++)
    for (let i = 0; i < na; i++) {
      const k = j * (na + 1) + i;
      const q = [k, k + 1, k + na + 1, k + na + 2];
      if (!q.some((v) => real[v]) || q.some((v) => id[v] < 0)) continue;
      // Wound to face up whichever way the frame is turned.
      index.push(id[q[0]], id[q[2]], id[q[1]], id[q[1]], id[q[2]], id[q[3]]);
    }
  return geometry(p, c, rm, index);
}

class Builder {
  p: number[] = [];
  c: number[] = [];
  rm: number[] = [];
  /** A triangle wound to face `toward` (a direction). */
  tri(a: V3, b: V3, c: V3, toward: V3, col: Rgb, f: Finish) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * toward[0] + (uz * vx - ux * vz) * toward[1] + (ux * vy - uy * vx) * toward[2];
    if (d < 0) this.p.push(...a, ...c, ...b);
    else this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      this.c.push(...col);
      this.rm.push(...f);
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, toward: V3, col: Rgb, f: Finish) {
    this.tri(a, b, c, toward, col, f);
    this.tri(a, c, d, toward, col, f);
  }
  /** A wall between two loops of equal count, facing away from (cx, cz),
   * biased up (turf) or down (rock under an overhang). */
  wall(upper: readonly V3[], lower: readonly V3[], cx: number, cz: number, col: (i: number) => Rgb, f: Finish, bias = 0.6) {
    const n = upper.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const mx = (upper[i][0] + upper[j][0]) / 2 - cx,
        mz = (upper[i][2] + upper[j][2]) / 2 - cz;
      const toward: V3 = [mx, Math.hypot(mx, mz) * bias, mz];
      this.tri(upper[i], upper[j], lower[i], toward, col(i * 2), f);
      this.tri(upper[j], lower[j], lower[i], toward, col(i * 2 + 1), f);
    }
  }
}

/** Catmull–Rom through `pts`, `per` samples a span. */
function spline(pts: readonly P2[], per = 6) {
  const out: P2[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i + 1 < pts.length; i++)
    for (let s = 0; s < per; s++) {
      const t = s / per;
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const h = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      out.push([h(0), h(1)]);
    }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Rings of the headland's rock under its turf, by the island's rock
 * language: [scale, y (the first absolute, the rest a share of the depth),
 * strata band]. */
const RINGS = {
  // Stanford: a banded sandstone mesa, stepped ledges, flat foot.
  stanford: [
    [1.045, -0.75, 0],
    [1.03, -0.3, 1],
    [0.9, -0.31, 1],
    [0.89, -0.58, 2],
    [0.74, -0.59, 2],
    [0.72, -0.82, 3],
    [0.5, -0.83, 3],
    [0.44, -1, 4],
  ],
  // Korea: a cleaved granite spire.
  korea: [
    [1.05, -0.8, 0],
    [0.9, -0.16, 1],
    [0.74, -0.34, 2],
    [0.52, -0.54, 3],
    [0.3, -0.76, 4],
    [0.1, -0.93, 5],
  ],
  // Home: a rounded earthen bowl.
  home: [
    [1.06, -0.8, 0],
    [0.97, -0.26, 1],
    [0.8, -0.5, 2],
    [0.5, -0.76, 3],
    [0.2, -0.93, 4],
  ],
} as const;
const SOIL = "#5e4632";

export function rockGeometry(world: GolfWorld, sides = 44) {
  const m = new Builder();
  const L = GOLF_HOLES[world];
  const look: Look = HOLE_LOOK[world];
  const spec = undersideSpec(world);
  const f = L.isle;
  const [ix, iz] = f.at;
  const Y = LAWN_Y + f.top;
  const seed = f.seed;

  // The headland: sod edge, topsoil, then the island's own strata.
  const rim: V3[] = blobLoop(fieldOutline(f), 0.999, sides).map(([a, b]) => {
    const [x, z] = toWorld(f, a, b);
    return [x, LAWN_Y + (fieldAt(f, a, b)?.h ?? f.top) + 0.012, z];
  });
  const cleave = world === "korea" ? 0.85 : world === "stanford" ? 0.5 : 0.25;
  const jitter = world === "korea" ? 0.16 : 0.07;
  const ring = (k: number, y: number, level: number): V3[] =>
    rim.map(([x, , z], i) => {
      const j = level < 2 ? 0.02 : jitter * (cleave * (hash01(seed, i, 3) - 0.5) + (1 - cleave) * (hash01(seed, i, level, 4) - 0.5)) * 2;
      const s = k * (1 + j);
      return [ix + (x - ix) * s, Y + y + (level > 2 ? (hash01(seed, i, level, 5) - 0.5) * 0.3 : 0), iz + (z - iz) * s];
    });
  const sod = ring(1.02, -0.5, 0);
  m.wall(rim, sod, ix, iz, (i) => tone(look.rough, 0.6 + 0.08 * hash01(seed, i, 2)), TURF);
  let upper = sod;
  const strata = (band: number, i: number, level: number) => tone(spec.strata[(band + seed) % spec.strata.length], (1 - spec.darken * Math.min(1, level / 6)) * (0.9 + 0.2 * hash01(seed, i, level, 6)));
  RINGS[world].forEach(([k, y, band], level) => {
    const lower = ring(k, level ? y * f.depth : y - 0.3, level + 1);
    m.wall(upper, lower, ix, iz, (i) => (band === 0 ? tone(SOIL, 0.85 + 0.15 * hash01(seed, i, 7)) : strata(band, i >> 1, level)), ROCK, -0.35);
    upper = lower;
  });
  // Foot: a point, or the mesa's flat underside.
  const tipY = Y - f.depth * (world === "stanford" ? 1.02 : 1.08);
  upper.forEach((q, i) => m.tri(q, upper[(i + 1) % upper.length], [ix, tipY, iz], [0, -1, 0], strata(4, i, 7), ROCK));

  // The neck: a natural arch, thick where it roots, thin over the gap.
  const n = f.neck!;
  const side = toWorld(f, 1, 0).map((v, i) => v - f.at[i]) as [number, number];
  const span: { l: V3; r: V3; ll: V3; lr: V3 }[] = [];
  const end = -f.rb * 0.75;
  const count = Math.ceil((end - n.from - 1.2) / 0.9);
  for (let s = 0; s <= count; s++) {
    const u = s / count,
      b = n.from + 1.2 + (end - n.from - 1.2) * u;
    const edge = (sa: number, inset: number, drop: number): V3 => {
      const a = n.a + sa * (n.half - inset);
      const [x, z] = toWorld(f, a, b);
      const h = fieldAt(f, n.a + sa * n.half * 0.999, b)?.h ?? f.top;
      return [x, LAWN_Y + h + 0.012 - drop, z];
    };
    const thick = 1 + 4.5 * (2 * u - 1) ** 4 + 0.25 * hash01(seed, s, 8);
    span.push({ l: edge(-1, 0, 0), r: edge(1, 0, 0), ll: edge(-1, 0.3, thick), lr: edge(1, 0.3, thick) });
  }
  for (let s = 0; s < count; s++) {
    const p = span[s],
      q = span[s + 1];
    const sodL: V3 = [p.l[0], p.l[1] - 0.3, p.l[2]],
      sodLq: V3 = [q.l[0], q.l[1] - 0.3, q.l[2]],
      sodR: V3 = [p.r[0], p.r[1] - 0.3, p.r[2]],
      sodRq: V3 = [q.r[0], q.r[1] - 0.3, q.r[2]];
    const grass = tone(look.rough, 0.62 + 0.08 * hash01(seed, s, 9));
    m.quad(p.l, q.l, sodLq, sodL, [-side[0], 0, -side[1]], grass, TURF);
    m.quad(p.r, q.r, sodRq, sodR, [side[0], 0, side[1]], grass, TURF);
    m.quad(sodL, sodLq, q.ll, p.ll, [-side[0], -0.2, -side[1]], strata(1 + (s & 1), s, 1), ROCK);
    m.quad(sodR, sodRq, q.lr, p.lr, [side[0], -0.2, side[1]], strata(1 + (s & 1), s + 3, 1), ROCK);
    m.quad(p.ll, q.ll, q.lr, p.lr, [0, -1, 0], strata(3, s, 4), ROCK);
  }

  // The tee: a raised box, mown across, with a step up from behind.
  const T = (a: number, b: number, y: number): V3 => {
    const [x, z] = toWorld({ ...f, at: L.tee }, a, b);
    return [x, LAWN_Y + y, z];
  };
  const [ha, hb] = TEE.half;
  const box = (a0: number, a1: number, b0: number, b1: number, top: number, cols: (k: number) => Rgb, fin: Finish) => {
    const t = [T(a0, b0, top), T(a1, b0, top), T(a1, b1, top), T(a0, b1, top)];
    const g = [T(a0 - 0.12, b0 - 0.12, 0), T(a1 + 0.12, b0 - 0.12, 0), T(a1 + 0.12, b1 + 0.12, 0), T(a0 - 0.12, b1 + 0.12, 0)];
    const mid = T((a0 + a1) / 2, (b0 + b1) / 2, 0);
    m.wall(t, g, mid[0], mid[2], () => tone(look.fringe, 0.72), TURF);
    m.quad(t[0], t[1], t[2], t[3], [0, 1, 0], cols(0), fin);
  };
  box(-ha, ha, -hb - 0.55, -hb, TEE.step, () => tone(look.fringe, 0.95), TURF);
  for (let k = 0; k < 4; k++) box(-ha + (k * ha) / 2, -ha + ((k + 1) * ha) / 2, -hb, hb, TEE.top, () => tone(look.green[k & 1]), GREEN);

  // The cart path from the hut to the neck.
  const line = spline(L.corner?.path ?? []);
  const pathCol = tone(look.path);
  for (let i = 0; i + 1 < line.length; i++) {
    const edge = (k: number): [V3, V3] => {
      const q = line[k],
        r = line[Math.min(line.length - 1, k + 1)],
        o = line[Math.max(0, k - 1)];
      const d = Math.hypot(r[0] - o[0], r[1] - o[1]) || 1;
      const nx = (-(r[1] - o[1]) / d) * 0.6,
        nz = ((r[0] - o[0]) / d) * 0.6;
      return [
        [q[0] - nx, LAWN_Y + 0.03, q[1] - nz],
        [q[0] + nx, LAWN_Y + 0.03, q[1] + nz],
      ];
    };
    const [l0, r0] = edge(i),
      [l1, r1] = edge(i + 1);
    m.quad(l0, r0, r1, l1, [0, 1, 0], pathCol, PATH);
  }
  return geometry(m.p, m.c, m.rm);
}

/** The spill's ribbon (position, uv in metres down, fade) for the falls'
 * material: over the lip, a short curl, then straight down. */
export function fallGeometry(f: Field, length = 15) {
  const { dir, reach } = spillOf(f);
  const [pa, pb] = f.pond!;
  const Y = LAWN_Y + f.top + WATER - 0.3;
  const rows: [number, number, number][] = [
    [reach - 0.4, 0.3, 0.42],
    [reach + 0.5, 0.05, 0.45],
    [reach + 1, -0.3, 0.5],
    [reach + 1.3, -1.1, 0.55],
    [reach + 1.4, -length * 0.45, 0.7],
    [reach + 1.42, -length, 0.85],
  ];
  const p: number[] = [],
    uv: number[] = [],
    fade: number[] = [],
    index: number[] = [];
  let run = 0;
  rows.forEach(([t, dy, w], i) => {
    if (i) run += Math.hypot(t - rows[i - 1][0], dy - rows[i - 1][1]);
    for (const s of [-1, 1]) {
      const [x, z] = toWorld(f, pa + dir[0] * t - dir[1] * w * s, pb + dir[1] * t + dir[0] * w * s);
      p.push(x, Y + dy, z);
      uv.push(s < 0 ? 0 : 1, run);
      fade.push(i < 4 ? 1 : i === 4 ? 0.85 : 0);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("fade", new THREE.Float32BufferAttribute(fade, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

