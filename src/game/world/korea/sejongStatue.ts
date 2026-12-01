import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sculptedMaterial } from "../Surface";

/**
 * The King Sejong monument of Gwanghwamun Square, sculpted in code: the
 * seated king in his gonryongpo (folded robe, belt, dragon roundel) and
 * ikseongwan (the two-tier cap with upright wings), right hand raised open,
 * left hand holding the open Hunminjeongeum on his knee, on a throne; a
 * stepped pale granite pedestal with a bronze inscription panel; and on the
 * terrace at his feet the three instruments of his reign (armillary sphere,
 * rain gauge, hemispherical sundial).
 *
 * Two meshes: everything bronze is one vertex-coloured geometry on one
 * material, the granite another. Both materials are the sculpted surface
 * with vertex colours (the program the giwa roofs already use). Local frame:
 * origin at the statue's ground point, facing +z.
 */

/** Top of the pedestal (the figure sits here), and the figure's scale. */
export const SEJONG = { seat: 2.02, scale: 0.88, back: -0.5 } as const;
/** The pedestal stands back on its base, leaving a terrace in front. */
const PZ = -0.3;

type Ring = readonly [y: number, cz: number, rx: number, rz: number, fold?: number];
type Piece = THREE.BufferGeometry;

/** Stash a relief tone (-1 recess … +1 raised/polished) in the colour slot. */
function toned(geometry: Piece, tone: number | ((i: number) => number)) {
  geometry.deleteAttribute("uv");
  const n = geometry.getAttribute("position").count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors[i * 3] = typeof tone === "number" ? tone : tone(i);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  return geometry;
}

/**
 * Stacked elliptical rings (a draped, lathe-like form). `fold` ripples the
 * radius around the ring so cloth falls in pleats; the ridges take a raised
 * tone and the valleys a recessed one. Closed top and bottom.
 */
function loft(rings: readonly Ring[], seg: number, folds = 0, tone = 0, cx = 0) {
  const positions: number[] = [],
    tones: number[] = [],
    indices: number[] = [];
  rings.forEach(([y, cz, rx, rz, fold = 0]) => {
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      // Pleats are sharper than a sine: narrow ridges, broad valleys.
      const wave = folds ? Math.cos(a * folds + Math.sin(a * 3) * 0.6) : 0;
      const ripple = folds ? Math.sign(wave) * Math.abs(wave) ** 0.7 : 0;
      const r = 1 + fold * ripple;
      positions.push(cx + Math.sin(a) * rx * r, y, cz + Math.cos(a) * rz * r);
      tones.push(tone + (fold ? ripple * 0.75 : 0));
    }
  });
  for (let j = 0; j < rings.length - 1; j++)
    for (let k = 0; k < seg; k++) {
      const a = j * seg + k,
        b = j * seg + ((k + 1) % seg);
      indices.push(a, b, a + seg, b, b + seg, a + seg);
    }
  for (const top of [false, true]) {
    const [y, cz] = rings[top ? rings.length - 1 : 0];
    const centre = positions.length / 3;
    positions.push(cx, y, cz);
    tones.push(tone);
    const row = top ? (rings.length - 1) * seg : 0;
    for (let k = 0; k < seg; k++) {
      const a = row + k,
        b = row + ((k + 1) % seg);
      if (top) indices.push(a, b, centre);
      else indices.push(b, a, centre);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return toned(geometry, (i) => tones[i]);
}

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();
type V = readonly [number, number, number];
function place(geometry: Piece, p: V, s: V, r: V = [0, 0, 0]) {
  M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S.set(...s));
  return geometry.applyMatrix4(M);
}
const ball = (p: V, radii: V, tone = 0, r?: V) =>
  toned(place(new THREE.SphereGeometry(1, 12, 8), p, radii, r), tone);
const box = (p: V, s: V, tone = 0, r?: V) =>
  toned(place(new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p, s, r), tone);
const drum = (p: V, s: V, tone = 0, r?: V, seg = 14, taper = 1) =>
  toned(place(new THREE.CylinderGeometry(0.5 * taper, 0.5, 1, seg), p, s, r), tone);
const hoop = (p: V, radius: number, r: V, tone = 0.5) =>
  toned(place(new THREE.TorusGeometry(radius, radius * 0.075, 5, 20), p, [1, 1, 1], r), tone);

/** A limb: round sections along a bent path [x, y, z, radius]. */
function limb(points: readonly (readonly [number, number, number, number])[], tone = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tube = new THREE.TubeGeometry(curve, 10, 1, 9, false);
  // Re-radius each section (TubeGeometry is unit radius about the curve).
  const position = tube.getAttribute("position");
  const centre = new THREE.Vector3(),
    v = new THREE.Vector3();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    curve.getPointAt(t, centre);
    const f = t * (points.length - 1),
      a = Math.min(points.length - 2, Math.floor(f));
    const radius = THREE.MathUtils.lerp(points[a][3], points[a + 1][3], f - a);
    for (let k = 0; k <= 9; k++) {
      const index = i * 10 + k;
      v.fromBufferAttribute(position, index).sub(centre).multiplyScalar(radius).add(centre);
      position.setXYZ(index, v.x, v.y, v.z);
    }
  }
  tube.computeVertexNormals();
  const ends = [points[0], points[points.length - 1]].map(([x, y, z, radius]) =>
    ball([x, y, z], [radius, radius, radius], tone),
  );
  return [toned(tube, tone), ...ends];
}

function figure(): Piece[] {
  const pieces: Piece[] = [];
  const add = (...p: Piece[]) => pieces.push(...p);
  // The throne: seat, back and top rail (the robe hides most of it).
  add(box([0, 0.5, -0.32], [2.0, 1.0, 1.36], -0.5));
  add(box([0, 1.6, -0.9], [1.78, 1.5, 0.2], -0.45));
  add(box([0, 2.38, -0.9], [2.0, 0.14, 0.3], 0.15));
  for (const side of [-1, 1]) add(ball([side * 1.0, 2.5, -0.9], [0.13, 0.15, 0.17], 0.4));
  // The robe over lap and legs, falling in pleats to the footstool.
  add(
    loft(
      [
        [0.0, 0.3, 1.3, 1.07, 0.075],
        [0.42, 0.33, 1.2, 1.02, 0.07],
        [0.9, 0.36, 1.1, 0.98, 0.045],
        [1.2, 0.33, 1.0, 0.9, 0.015],
        [1.32, 0.28, 0.7, 0.62],
      ],
      48,
      15,
    ),
  );
  for (const side of [-1, 1]) {
    add(ball([side * 0.52, 1.13, 0.93], [0.37, 0.3, 0.42], 0.3));
    // Boot toes under the hem.
    add(ball([side * 0.42, 0.1, 1.36], [0.2, 0.13, 0.26], -0.2));
  }
  // Torso: waist, chest, sloping shoulders, round collar.
  add(
    loft(
      [
        [1.12, -0.1, 0.84, 0.6, 0.02],
        [1.6, -0.12, 0.8, 0.56, 0.025],
        [2.1, -0.14, 0.86, 0.54, 0.02],
        [2.42, -0.15, 0.9, 0.5, 0.01],
        [2.6, -0.15, 0.56, 0.4],
        [2.72, -0.13, 0.27, 0.27],
      ],
      32,
      9,
    ),
  );
  add(loft([[2.66, -0.12, 0.33, 0.32], [2.76, -0.12, 0.3, 0.29]], 16, 0, 0.55));
  // The jade belt, worn loose, with its plates.
  add(loft([[1.6, -0.08, 0.93, 0.71], [1.74, -0.08, 0.93, 0.71]], 28, 0, 0.6));
  for (let k = -2; k <= 2; k++)
    add(box([k * 0.3, 1.67, 0.63 - Math.abs(k) * 0.035], [0.17, 0.1, 0.04], 0.95, [0, k * 0.2, 0]));
  // The dragon roundel on the chest and one on each shoulder.
  add(drum([0, 2.1, 0.4], [0.56, 0.05, 0.56], 0.85, [Math.PI / 2 - 0.05, 0, 0], 16));
  add(hoop([0, 2.1, 0.43], 0.2, [-0.05, 0, 0], 1));
  for (const side of [-1, 1]) add(ball([side * 0.72, 2.5, -0.12], [0.2, 0.05, 0.2], 0.8, [0, 0, side * -0.45]));
  // Head, ears, a calm face: nose, moustache, the pointed beard.
  add(drum([0, 2.8, -0.1], [0.36, 0.3, 0.36], -0.1, undefined, 10));
  add(ball([0, 3.06, -0.07], [0.3, 0.37, 0.32], 0.5));
  for (const side of [-1, 1]) {
    add(ball([side * 0.3, 3.04, -0.1], [0.05, 0.11, 0.07], 0.1));
    add(box([side * 0.115, 3.12, 0.225], [0.11, 0.022, 0.05], -0.9, [0, side * 0.35, side * -0.08]));
    add(box([side * 0.12, 3.185, 0.215], [0.13, 0.025, 0.05], -0.35, [0, side * 0.35, side * 0.12]));
    add(box([side * 0.085, 2.925, 0.24], [0.15, 0.035, 0.05], -0.6, [0, side * 0.3, side * -0.3]));
  }
  add(box([0, 3.03, 0.27], [0.07, 0.15, 0.1], 0.5, [-0.25, 0, 0]));
  add(ball([0, 2.76, 0.19], [0.1, 0.19, 0.07], -0.55, [0.2, 0, 0]));
  // Ikseongwan: the low front tier, the tall back tier, two upright wings.
  add(
    loft(
      [
        [3.2, -0.07, 0.335, 0.35],
        [3.4, -0.06, 0.32, 0.33],
        [3.5, -0.04, 0.24, 0.25],
        [3.54, -0.04, 0.1, 0.1],
      ],
      16,
      0,
      -0.4,
    ),
  );
  add(ball([0, 3.5, -0.2], [0.29, 0.27, 0.2], -0.4));
  for (const side of [-1, 1])
    add(ball([side * 0.2, 3.9, -0.34], [0.15, 0.34, 0.045], -0.15, [0.08, 0, side * -0.22]));

  // His right arm (−x): raised from the elbow, the hand open, palm out.
  add(...limb([[-0.8, 2.4, -0.12, 0.29], [-1.13, 1.82, 0.2, 0.31], [-1.02, 2.2, 0.74, 0.2]], 0.1));
  add(ball([-1.13, 1.52, 0.42], [0.19, 0.56, 0.44], -0.1, [0.25, 0, 0]));
  add(ball([-1.13, 1.2, 0.32], [0.12, 0.3, 0.34], -0.4, [0.25, 0, 0]));
  add(loft([[2.18, 0.74, 0.25, 0.25], [2.26, 0.76, 0.26, 0.26]], 12, 0, 0.5, -1.02));
  add(ball([-1.0, 2.44, 0.83], [0.15, 0.17, 0.065], 0.45, [-0.15, 0.2, 0]));
  for (let k = 0; k < 4; k++) {
    const f = k - 1.5;
    add(
      box(
        [-1.0 + f * 0.073, 2.7 - Math.abs(f) * 0.025, 0.86],
        [0.06, 0.27, 0.06],
        0.5,
        [-0.2, 0.2, f * -0.07],
      ),
    );
  }
  add(box([-0.8, 2.5, 0.85], [0.06, 0.2, 0.06], 0.5, [-0.1, 0.2, -0.75]));
  // His left arm (+x): resting on the knee, the open book in the hand.
  add(...limb([[0.8, 2.4, -0.12, 0.29], [1.13, 1.76, 0.16, 0.31], [0.74, 1.5, 0.8, 0.2]], 0.1));
  add(ball([1.14, 1.42, 0.3], [0.19, 0.52, 0.44], -0.1, [0.2, 0, 0]));
  add(ball([0.62, 1.47, 0.98], [0.15, 0.08, 0.17], 0.45));
  for (const side of [-1, 1]) {
    const page = box([side * 0.18, 0, 0], [0.36, 0.045, 0.5], 0.9, [0, 0, side * 0.2]);
    add(place(page, [0.6, 1.6, 1.06], [1, 1, 1], [0.5, 0, 0]));
    for (let line = 0; line < 4; line++) {
      const rule = box([side * 0.18, 0.03, -0.15 + line * 0.1], [0.24, 0.012, 0.03], -0.6, [0, 0, side * 0.2]);
      add(place(rule, [0.6, 1.6, 1.06], [1, 1, 1], [0.5, 0, 0]));
    }
  }
  return pieces.map((piece) => place(piece, [0, SEJONG.seat, SEJONG.back], [SEJONG.scale, SEJONG.scale, SEJONG.scale]));
}

/** Where the three instruments stand on the apron (local x). */
const INSTRUMENTS = [-1.55, 0, 1.55] as const;
const IZ = 1.43,
  IY = 0.815,
  /** The rain gauge stands low, clear of the inscription behind it. */
  GY = 0.57;

function instruments(): Piece[] {
  const [ax, gx, sx] = INSTRUMENTS;
  const pieces: Piece[] = [];
  // Honcheonui, the armillary sphere: three rings, an axis, a footed stand.
  for (const [radius, r] of [[0.27, [Math.PI / 2, 0, 0]], [0.27, [0, 0, 0]], [0.22, [0.42, 0.5, 0]], [0.25, [0, Math.PI / 2, 0]]] as [number, V][])
    pieces.push(hoop([ax, IY + 0.42, IZ], radius, r));
  pieces.push(ball([ax, IY + 0.42, IZ], [0.06, 0.06, 0.06], 0.9));
  pieces.push(drum([ax, IY + 0.42, IZ], [0.02, 0.6, 0.02], 0.2, [0.42, 0, 0], 5));
  pieces.push(drum([ax, IY + 0.08, IZ], [0.07, 0.16, 0.07], 0, undefined, 8));
  for (const r of [0, Math.PI / 2]) pieces.push(box([ax, IY + 0.025, IZ], [0.46, 0.05, 0.07], -0.2, [0, r + Math.PI / 4, 0]));
  // Cheugugi, the rain gauge: a plain bronze cylinder with two bands.
  pieces.push(drum([gx, GY + 0.21, IZ], [0.2, 0.42, 0.2], 0.1, undefined, 14));
  for (const y of [0.1, 0.27, 0.41]) pieces.push(drum([gx, GY + y, IZ], [0.225, 0.03, 0.225], 0.8, undefined, 14));
  pieces.push(drum([gx, GY + 0.428, IZ], [0.16, 0.012, 0.16], -1, undefined, 14));
  // Angbuilgu, the bowl sundial: a hemisphere on four legs, a gnomon inside.
  const bowl = new THREE.LatheGeometry(
    [[0, -0.22], [0.14, -0.19], [0.24, -0.1], [0.28, 0], [0.31, 0], [0.31, 0.03], [0.25, 0.03], [0.2, -0.08], [0.11, -0.15], [0, -0.17]].map(
      ([x, y]) => new THREE.Vector2(x, y),
    ),
    16,
  );
  pieces.push(toned(place(bowl, [sx, IY + 0.36, IZ], [1, 1, 1]), (i) => (i % 10 > 5 ? -0.5 : 0.35)));
  pieces.push(drum([sx, IY + 0.3, IZ - 0.04], [0.02, 0.2, 0.02], 0.9, [0.5, 0, 0], 5, 0.2));
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
    pieces.push(drum([sx + dx * 0.15, IY + 0.1, IZ + dz * 0.15], [0.05, 0.2, 0.05], -0.1, [dz * -0.25, 0, dx * 0.25], 6));
  return pieces;
}

/** 세종대왕 in raised strokes: per syllable, segments [x1, y1, x2, y2] and
 * rings [cx, cy, r] in a unit cell (y up). */
const NAME: readonly (readonly (readonly number[])[])[] = [
  [[0.27, 0.88, 0.04, 0.12], [0.27, 0.88, 0.5, 0.12], [0.72, 0.05, 0.72, 0.95], [0.93, 0, 0.93, 1], [0.54, 0.52, 0.72, 0.52]],
  [[0.18, 0.96, 0.82, 0.96], [0.5, 0.96, 0.2, 0.64], [0.5, 0.96, 0.8, 0.64], [0.5, 0.56, 0.5, 0.44], [0.08, 0.44, 0.92, 0.44], [0.5, 0.17, 0.15]],
  [[0.06, 0.86, 0.5, 0.86], [0.08, 0.86, 0.08, 0.14], [0.06, 0.14, 0.5, 0.14], [0.68, 0.05, 0.68, 0.95], [0.93, 0, 0.93, 1], [0.68, 0.52, 0.93, 0.52]],
  [[0.3, 0.8, 0.15], [0.3, 0.62, 0.3, 0.5], [0.04, 0.5, 0.6, 0.5], [0.8, 0.4, 0.8, 1], [0.8, 0.74, 0.98, 0.74], [0.5, 0.17, 0.15]],
];
function inscription(): Piece[] {
  const size = 0.3,
    gap = 0.4,
    z = PZ + 1.188,
    y0 = 1.34 - size / 2;
  return NAME.flatMap((strokes, k) => {
    const x0 = (k - 1.5) * gap - size / 2;
    return strokes.map((s) => {
      if (s.length === 3)
        return toned(place(new THREE.TorusGeometry(s[2] * size, 0.014, 4, 12), [x0 + s[0] * size, y0 + s[1] * size, z], [1, 1, 1]), 1);
      const [x1, y1, x2, y2] = s.map((v) => v * size);
      const length = Math.hypot(x2 - x1, y2 - y1);
      return box([x0 + (x1 + x2) / 2, y0 + (y1 + y2) / 2, z], [length + 0.02, 0.03, 0.03], 1, [0, 0, Math.atan2(y2 - y1, x2 - x1)]);
    });
  });
}

const hash = (x: number, y: number, z: number) => {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return h - Math.floor(h);
};

/** Tones → colours: dark warm bronze, golden where raised or handled,
 * verdigris settling in the recesses and on surfaces the rain reaches. */
function patinate(geometry: Piece) {
  const position = geometry.getAttribute("position"),
    normal = geometry.getAttribute("normal"),
    color = geometry.getAttribute("color");
  const dark = new THREE.Color("#3a2c1c"),
    mid = new THREE.Color("#86643a"),
    light = new THREE.Color("#ab8548"),
    green = new THREE.Color("#4f7a66"),
    c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const tone = THREE.MathUtils.clamp(color.getX(i), -1, 1);
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const grain = hash(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5));
    c.copy(mid).lerp(tone > 0 ? light : dark, Math.abs(tone) * 0.85);
    const wet = Math.max(0, normal.getY(i)) * 0.16 + Math.max(0, -tone) * 0.3 + (grain - 0.5) * 0.2 + 0.07;
    c.lerp(green, THREE.MathUtils.clamp(wet, 0, 0.42));
    c.multiplyScalar(0.94 + grain * 0.12);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return geometry;
}

function merged(pieces: Piece[]) {
  const geometry = mergeGeometries(pieces.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  pieces.forEach((p) => p.dispose());
  return geometry;
}

/** Pale granite: stepped base with an apron for the instruments, the die,
 * a cornice and cap, and a plinth under each instrument. */
function granite() {
  const stone = (p: V, s: V, hex: string) => {
    const g = box(p, s);
    const color = g.getAttribute("color"),
      position = g.getAttribute("position");
    const c = new THREE.Color();
    for (let i = 0; i < color.count; i++) {
      // Each face a shade apart, so the courses read without texture.
      const face = Math.floor(i / 6);
      const shade = 0.95 + hash(face + p[1] * 7, p[0], s[0]) * 0.1 - (position.getY(i) < p[1] ? 0.04 : 0);
      c.set(hex).multiplyScalar(shade);
      color.setXYZ(i, c.r, c.g, c.b);
    }
    return g;
  };
  const pieces = [
    stone([0, 0.3, 0], [4.1, 0.26, 3.4], "#b5ad9c"),
    stone([0, 0.52, PZ + 0.05], [3.74, 0.18, 2.9], "#c3bba9"),
    stone([0, 0.68, PZ], [3.36, 0.14, 2.62], "#b9b09e"),
    stone([0, 1.3, PZ], [3.08, 1.1, 2.3], "#d6cebc"),
    stone([0, 1.9, PZ], [3.4, 0.14, 2.6], "#c9c1ae"),
    stone([0, SEJONG.seat - 0.03, PZ], [3.2, 0.1, 2.44], "#d2cab8"),
    ...INSTRUMENTS.flatMap((x) =>
      x
        ? [stone([x, 0.6, IZ], [0.44, 0.34, 0.4], "#c9c1ae"), stone([x, 0.79, IZ], [0.5, 0.05, 0.46], "#d6cebc")]
        : [stone([x, 0.5, IZ], [0.44, 0.14, 0.4], "#c9c1ae")],
    ),
  ];
  return merged(pieces);
}

let built: { bronze: Piece; stone: Piece } | null = null;
export function sejongGeometry() {
  if (built) return built;
  const bronze = patinate(
    merged([
      ...figure(),
      ...instruments(),
      // The inscription panel on the die's front, the name in raised gilt.
      box([0, 1.34, PZ + 1.155], [1.9, 0.6, 0.03], -0.8),
      box([0, 1.34, PZ + 1.165], [1.78, 0.48, 0.03], -0.55),
      ...inscription(),
    ]),
  );
  built = { bronze, stone: granite() };
  return built;
}

export const sejongBronze = sculptedMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.4 });
/** Dressed, polished granite (no ashlar detail: the courses are modelled). */
export const sejongGranite = sculptedMaterial({ vertexColors: true, roughness: 0.62 });
