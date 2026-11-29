import * as THREE from "three";
import { Kit, type Piece, type Shape, type V3 } from "../life/kit";
import { GYM_DECOR, GYM_STATIONS, gymStation, type GymStation } from "../../core/gymStations";

/**
 * The gym's equipment, at the avatar's scale (it stands about 1.25 m; a
 * bench top is 0.46, an Olympic bar 1.45 long). Everything is kit pieces
 * drawn by one instanced mesh per shape (scenes/gym/GymFloor.tsx); the
 * implements that move (bars, dumbbells, handles, cables, ropes, levers)
 * are pieces too, kept at the end of each shape's list: at rest they sit
 * on their racks, during a set they follow the hands, so nothing is ever
 * drawn twice. Collision is gymStations.ts (the same footprints).
 */
export type Part = { shape: Shape; i: number; rest: Piece };
export type GymBuild = {
  /** Every piece by shape; a part's `i` indexes its shape's list. */
  pieces: Record<Shape, Piece[]>;
  parts: Record<string, Record<string, Part>>;
};

const FRAME = "#2b3134",
  STEEL = "#9aa3a3",
  CHROME = "#c9cfbf",
  PAD = "#8c2f2f",
  PAD2 = "#34494a",
  PLATE = "#30393b",
  RUBBER = "#252c2e",
  WOOD = "#b8915e";
const SEAT = 0.46;

let k: Kit;
let parts: Record<string, Part> = {};
const moving: Piece[] = [];
// Two shapes only (slabs and cylinders): the whole gym is two draws.
const box = (p: V3, s: V3, c = PAD, r?: V3) => k.slab(p, s, c, r);
const slab = (p: V3, s: V3, c = FRAME, r?: V3) => k.slab(p, s, c, r);
const cyl = (p: V3, s: V3, c = STEEL, r?: V3) => k.cyl(p, s, c, r);
/** A vertical post from the floor to `h`. */
const post = (x: number, z: number, h: number, w = 0.06, c = FRAME) => slab([x, h / 2, z], [w, h, w], c);
/** A round rod between two local points. */
function rod(a: V3, b: V3, r: number, c = STEEL, shape: "cyl" | "slab" = "cyl") {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const rot: V3 = [Math.acos(Math.max(-1, Math.min(1, dy / len))), Math.atan2(dx, dz), 0];
  const p: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  if (shape === "cyl") cyl(p, [r, len, r], c, rot);
  else slab(p, [r * 2, len, r * 2], c, rot);
}
/** A moving part: drawn like any piece, then taken off the static list. */
function mv(name: string, draw: () => void) {
  draw();
  const piece = k.statics.pop()!;
  moving.push(piece);
  parts[name] = { shape: piece.shape, i: -1, rest: piece };
}
const Y: V3 = [0, 0, Math.PI / 2];
const AXIS_Z: V3 = [Math.PI / 2, 0, 0];

/** A barbell lying along local x at `p`. */
function barbell(p: V3, len = 1.45, name = "bar") {
  mv(name, () => cyl(p, [0.018, len, 0.018], CHROME, Y));
  for (const s of [1, -1]) mv(`${name}${s > 0 ? "L" : "R"}`, () => cyl([p[0] + s * (len / 2 - 0.13), p[1], p[2]], [0.15, 0.05, 0.15], PLATE, Y));
}
/** A dumbbell lying along local x at `p` (two hex heads on a handle). */
function dumbbell(name: string, p: V3, c = PLATE) {
  mv(name, () => cyl(p, [0.014, 0.2, 0.014], CHROME, Y));
  for (const s of [1, -1]) mv(`${name}${s > 0 ? "a" : "b"}`, () => cyl([p[0] + s * 0.075, p[1], p[2]], [0.045, 0.05, 0.045], c, Y));
}
/** A weight stack: frame, guide rods, plates; its top plate rides up. */
function stack(x: number, z: number, h = 1.1) {
  for (const s of [-1, 1]) post(x + s * 0.15, z, h, 0.05);
  slab([x, h, z], [0.36, 0.05, 0.14]);
  for (const s of [-1, 1]) cyl([x + s * 0.06, h / 2, z], [0.008, h, 0.008], CHROME);
  for (let i = 0; i < 7; i++) slab([x, 0.06 + i * 0.045, z], [0.22, 0.04, 0.1], i % 2 ? PLATE : "#3a4547");
  mv("stack", () => slab([x, 0.06 + 7 * 0.045, z], [0.22, 0.04, 0.1], PAD));
  // The cable from the stack to its pulley.
  mv("stackCable", () => slab([x, h * 0.6, z], [0.008, h * 0.5, 0.008], RUBBER));
}
/** A padded bench along local z from z0 to z1, top at `top`. */
function bench(z0: number, z1: number, top = SEAT, w = 0.34) {
  const zc = (z0 + z1) / 2,
    len = z1 - z0;
  box([0, top - 0.04, zc], [w, 0.08, len]);
  slab([0, top - 0.11, zc], [0.08, 0.06, len - 0.1]);
  for (const z of [z0 + 0.1, z1 - 0.1]) {
    slab([0, (top - 0.12) / 2, z], [0.06, top - 0.12, 0.06]);
    slab([0, 0.02, z], [w + 0.04, 0.04, 0.06]);
  }
}
/** A seat with an upright back pad (machines): seat at the origin. */
function machineSeat(back: number | null = -0.165, top = SEAT) {
  box([0, top - 0.04, 0.02], [0.36, 0.08, 0.34]);
  slab([0, top / 2 - 0.04, 0], [0.08, top - 0.08, 0.08]);
  slab([0, 0.03, 0], [0.5, 0.05, 0.6]);
  if (back === null) return;
  box([0, top + 0.33, back], [0.34, 0.5, 0.07], PAD);
  slab([0, (top + 0.6) / 2, back - 0.06], [0.06, top + 0.6, 0.06]);
}
/** The machine frame behind a seat: two posts and a top bar. */
function machineFrame(back = -0.32, h = 1.3) {
  for (const s of [-1, 1]) post(s * 0.32, back, h, 0.07);
  slab([0, h, back], [0.72, 0.07, 0.07]);
  slab([0, 0.03, back], [0.8, 0.05, 0.3]);
}
/** A rubber floor mat (0.62 × 1.5), its top just under the soles. */
const floorMat = (x: number, z: number, c = "#4f86a0", turn = 0) => slab([x, 0.155, z], [0.62, 0.03, 1.5], c, [0, turn, 0]);

// --- the stations, each in its own frame (avatar at the origin, facing +z)
const BUILD: Record<string, () => void> = {
  flatbench() {
    bench(-0.72, 0.44);
    for (const s of [-1, 1]) {
      post(s * 0.55, -0.5, 1.02);
      slab([s * 0.55, 0.94, -0.46], [0.05, 0.04, 0.08], PAD);
      slab([s * 0.55, 0.02, -0.5], [0.08, 0.04, 0.5]);
    }
    barbell([0, 0.965, -0.47]);
    for (const s of [1, -1]) dumbbell(s > 0 ? "dbL" : "dbR", [s * 0.36, 0.225, 0.25]);
  },
  incline() {
    box([0, SEAT - 0.04, 0.05], [0.36, 0.08, 0.36]);
    // Backrest at 40 degrees, its face under the reclined back.
    box([0, 0.6, -0.27], [0.34, 0.08, 0.72], PAD, [0.7, 0, 0]);
    slab([0, 0.38, -0.3], [0.08, 0.6, 0.08], FRAME, [0.6, 0, 0]);
    slab([0, 0.22, 0], [0.08, 0.36, 0.08]);
    slab([0, 0.02, -0.15], [0.5, 0.04, 0.9]);
    for (const s of [-1, 1]) {
      post(s * 0.55, -0.66, 1.3);
      slab([s * 0.55, 1.17, -0.62], [0.05, 0.04, 0.08], PAD);
    }
    barbell([0, 1.195, -0.63]);
    for (const s of [1, -1]) dumbbell(s > 0 ? "dbL" : "dbR", [s * 0.38, 0.225, 0.28]);
  },
  chestpress() {
    machineSeat();
    machineFrame();
    stack(0.62, -0.25);
    for (const s of [1, -1]) {
      const n = s > 0 ? "L" : "R";
      mv(`lever${n}`, () => slab([s * 0.28, 1.0, -0.05], [0.04, 0.5, 0.04], FRAME));
      mv(`handle${n}`, () => cyl([s * 0.2, 0.9, 0.15], [0.018, 0.14, 0.018], RUBBER));
    }
  },
  pecdeck() {
    machineSeat();
    machineFrame(-0.32, 1.45);
    stack(0.62, -0.25, 1.3);
    for (const s of [1, -1]) {
      const n = s > 0 ? "L" : "R";
      mv(`lever${n}`, () => slab([s * 0.2, 1.38, 0], [0.04, 0.3, 0.04], FRAME, AXIS_Z));
      mv(`handle${n}`, () => box([s * 0.35, 0.95, 0.05], [0.05, 0.22, 0.07], PAD2));
    }
  },
  shoulderpress() {
    machineSeat();
    machineFrame(-0.34, 1.6);
    stack(0.62, -0.25, 1.3);
    for (const s of [1, -1]) {
      const n = s > 0 ? "L" : "R";
      mv(`lever${n}`, () => slab([s * 0.26, 1.3, -0.15], [0.04, 0.4, 0.04], FRAME, AXIS_Z));
      mv(`handle${n}`, () => cyl([s * 0.2, 1.1, 0.05], [0.018, 0.12, 0.018], RUBBER, AXIS_Z));
    }
  },
  latpull() {
    machineSeat(null, 0.48);
    for (const s of [-1, 1]) box([s * 0.1, 0.66, 0.2], [0.14, 0.07, 0.07], PAD, [0, 0, 0]);
    slab([0, 0.55, 0.2], [0.05, 0.16, 0.05]);
    post(0, 0.62, 1.95, 0.1);
    slab([0, 1.92, 0.31], [0.08, 0.07, 0.68]);
    cyl([0, 1.87, -0.02], [0.05, 0.03, 0.05], RUBBER, Y);
    slab([0, 0.03, 0.4], [0.5, 0.05, 0.9]);
    stack(0, 0.82, 1.2);
    mv("bar", () => cyl([0, 1.62, 0.04], [0.016, 0.9, 0.016], CHROME, Y));
    mv("cable", () => slab([0, 1.75, 0.0], [0.008, 0.25, 0.008], RUBBER));
  },
  cablerow() {
    bench(-0.5, 0.36, 0.36, 0.3);
    box([0, 0.33, 0.47], [0.36, 0.2, 0.06], FRAME, [-0.5, 0, 0]);
    post(0, 1.02, 1.6, 0.1);
    cyl([0, 0.35, 0.96], [0.05, 0.03, 0.05], RUBBER, Y);
    slab([0, 0.03, 0.6], [0.5, 0.05, 1.0]);
    stack(0, 1.22, 1.2);
    mv("handle", () => slab([0, 0.45, 0.6], [0.16, 0.03, 0.04], RUBBER));
    mv("cable", () => slab([0, 0.38, 0.8], [0.008, 0.35, 0.008], RUBBER, [Math.PI / 2, 0, 0]));
  },
  tower() {
    for (const s of [-1, 1]) {
      post(s * 0.7, 0.5, 1.95, 0.09);
      cyl([s * 0.7, 1.75, 0.42], [0.04, 0.03, 0.04], RUBBER, Y);
    }
    slab([0, 1.92, 0.5], [1.5, 0.08, 0.1]);
    slab([0, 0.03, 0.5], [1.6, 0.05, 0.32]);
    post(0, 0.58, 1.9, 0.05, CHROME);
    stack(0.35, 0.58, 1.3);
    mv("carriage", () => slab([0, 1.82, 0.52], [0.1, 0.1, 0.1], PAD));
    mv("handle", () => slab([0, 1.2, 0.48], [0.24, 0.025, 0.025], RUBBER));
    mv("cable", () => slab([0, 1.5, 0.5], [0.008, 0.6, 0.008], RUBBER));
    mv("handle2", () => slab([-0.7, 1.4, 0.42], [0.025, 0.12, 0.025], RUBBER));
    mv("cable2", () => slab([-0.7, 1.6, 0.42], [0.008, 0.3, 0.008], RUBBER));
  },
  pulldip() {
    for (const s of [-1, 1]) {
      post(s * 0.45, -0.25, 1.75, 0.07);
      slab([s * 0.45, 0.03, -0.15], [0.1, 0.05, 0.8]);
      slab([s * 0.38, 1.6, -0.12], [0.18, 0.04, 0.04], FRAME);
      // Dip handles, sticking forward.
      slab([s * 0.32, 0.95, -0.22], [0.25, 0.04, 0.04]);
      cyl([s * 0.19, 0.95, 0.08], [0.0225, 0.62, 0.0225], RUBBER, AXIS_Z);
      // Elbow pads for knee raises.
      box([s * 0.26, 1.18, -0.12], [0.1, 0.05, 0.24], PAD);
    }
    box([0, 1.0, -0.27], [0.36, 0.5, 0.06], PAD);
    cyl([0, 1.6, 0.03], [0.0225, 1.0, 0.0225], CHROME, Y);
    slab([0, 1.75, -0.25], [0.97, 0.06, 0.07]);
  },
  dumbbells() {
    // Two sloped tiers, eight graded pairs; the middle pair is the one you use.
    for (const s of [-1, 1]) {
      post(s * 1.15, -0.95, 0.8, 0.06);
      slab([s * 1.15, 0.03, -0.95], [0.08, 0.05, 0.6]);
    }
    for (const [y, z] of [[0.48, -0.8], [0.74, -1.0]] as const) slab([0, y - 0.04, z], [2.4, 0.03, 0.26], FRAME, [-0.25, 0, 0]);
    for (let i = 0; i < 8; i++) {
      if (i === 3 || i === 4) continue;
      const x = -0.98 + i * 0.28,
        hue = i % 2 ? PLATE : "#3d4a4c";
      for (const [y, z] of [[0.52, -0.8], [0.78, -1.0]] as const) {
        slab([x, y, z], [0.2, 0.025, 0.025], CHROME);
        for (const s of [-1, 1]) slab([x + s * 0.075, y, z], [0.05, 0.08, 0.08], hue);
      }
    }
    for (const s of [1, -1]) dumbbell(s > 0 ? "dbL" : "dbR", [-0.98 + (s > 0 ? 3 : 4) * 0.28, 0.52, -0.8]);
  },
  rack() {
    slab([0, 0.155, 0], [1.3, 0.03, 1.2], WOOD);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) post(sx * 0.45, sz * 0.4, 1.75, 0.06);
      slab([sx * 0.45, 1.72, 0], [0.06, 0.06, 0.86]);
      slab([sx * 0.45, 0.97, 0.36], [0.05, 0.04, 0.1], PAD);
      slab([sx * 0.45, 0.45, 0], [0.04, 0.04, 0.8], STEEL);
      // Plate storage on the back uprights.
      cyl([sx * 0.56, 0.4, -0.4], [0.015, 0.2, 0.015], CHROME, Y);
      for (let i = 0; i < 2; i++) cyl([sx * (0.6 + i * 0.05), 0.4, -0.4], [0.15 - i * 0.04, 0.04, 0.15 - i * 0.04], PLATE, Y);
    }
    for (const z of [-0.4, 0.4]) slab([0, 1.72, z], [0.96, 0.06, 0.06]);
    cyl([0, 1.6, 0.4], [0.016, 0.95, 0.016], CHROME, Y);
    barbell([0, 0.995, 0.36]);
  },
  platform() {
    slab([0, 0.155, 0], [2.0, 0.03, 1.4], RUBBER, [0, Math.PI / 2, 0]);
    slab([0, 0.165, 0], [1.0, 0.012, 1.4], WOOD, [0, Math.PI / 2, 0]);
    barbell([0, 0.32, 0.12]);
  },
  hipthrust() {
    box([0, 0.38, -0.36], [1.0, 0.08, 0.36], PAD);
    for (const s of [-1, 1]) slab([s * 0.42, 0.18, -0.36], [0.06, 0.34, 0.3]);
    slab([0, 0.02, -0.36], [1.0, 0.04, 0.34]);
    floorMat(0, 0.48, "#567469", Math.PI / 2);
    barbell([0, 0.32, 1.3]);
  },
  calf() {
    slab([0, 0.205, 0.1], [0.5, 0.05, 0.2], RUBBER);
    slab([0, 0.11, 0.1], [0.5, 0.14, 0.2], FRAME);
    post(0, 0.33, 0.95, 0.05);
    cyl([0, 0.95, 0.31], [0.016, 0.24, 0.016], RUBBER, Y);
    slab([0, 0.03, 0.33], [0.3, 0.05, 0.3]);
  },
  legpress() {
    // Reclined seat; the sled runs up a 40 degree rail.
    box([0, 0.33, -0.02], [0.36, 0.07, 0.32]);
    box([0, 0.55, -0.28], [0.34, 0.06, 0.48], PAD, [1.05, 0, 0]);
    slab([0, 0.17, -0.1], [0.4, 0.3, 0.5]);
    for (const s of [-1, 1]) {
      rod([s * 0.25, 0.2, 0.05], [s * 0.25, 0.86, 0.85], 0.03, FRAME, "slab");
      slab([s * 0.23, 0.4, 0.0], [0.04, 0.03, 0.2], RUBBER);
    }
    slab([0, 0.03, 0.4], [0.6, 0.05, 1.5]);
    mv("sled", () => slab([0, 0.7, 0.35], [0.4, 0.34, 0.04], STEEL, [-0.7, 0, 0]));
    mv("carriage", () => slab([0, 0.66, 0.4], [0.5, 0.06, 0.24], FRAME, [-0.7, 0, 0]));
  },
  legext() {
    machineSeat(-0.2, 0.5);
    for (const s of [-1, 1]) slab([s * 0.23, 0.5, 0], [0.04, 0.04, 0.2], RUBBER);
    slab([0, 0.3, 0.26], [0.5, 0.06, 0.06]);
    stack(0.6, -0.2);
    mv("lever", () => slab([0.21, 0.4, 0.27], [0.04, 0.3, 0.04], FRAME));
    mv("roller", () => cyl([0, 0.26, 0.3], [0.045, 0.36, 0.045], PAD2, Y));
  },
  legcurl() {
    box([0, 0.49, 0.25], [0.36, 0.07, 1.0], PAD);
    for (const z of [-0.12, 0.62]) slab([0, 0.25, z], [0.08, 0.44, 0.08]);
    slab([0, 0.03, 0.25], [0.5, 0.05, 1.2]);
    for (const s of [-1, 1]) {
      post(s * 0.22, 0.72, 0.55, 0.04);
      cyl([s * 0.19, 0.5, 0.66], [0.018, 0.1, 0.018], RUBBER, Y);
    }
    stack(0.5, 0.3);
    mv("lever", () => slab([0.21, 0.5, -0.38], [0.04, 0.3, 0.04], FRAME, AXIS_Z));
    mv("roller", () => cyl([0, 0.56, -0.5], [0.045, 0.36, 0.045], PAD2, Y));
  },
  kettlebells() {
    slab([0, 0.32, -0.85], [1.5, 0.04, 0.4], FRAME);
    for (const s of [-1, 1]) post(s * 0.72, -0.85, 0.32, 0.05);
    for (let i = 0; i < 5; i++) {
      const x = -0.55 + i * 0.27,
        r = 0.06 + i * 0.008;
      cyl([x, 0.34 + r, -0.85], [r, r * 1.7, r], i % 2 ? "#a44b35" : PLATE);
      slab([x, 0.34 + r * 2 + 0.02, -0.85], [r * 1.3, 0.025, 0.025], STEEL);
    }
    mv("kb", () => cyl([0.3, 0.15, 0.25], [0.075, 0.13, 0.075], "#a44b35"));
    mv("kbHandle", () => slab([0.3, 0.24, 0.25], [0.1, 0.022, 0.022], STEEL));
  },
  ropes() {
    box([0, 0.25, 2.6], [0.24, 0.5, 0.24], FRAME);
    for (const s of [1, -1])
      for (let i = 0; i < 6; i++) mv(`rope${s > 0 ? "L" : "R"}${i}`, () => slab([s * 0.2, 0.2, 2.4 - i * 0.4], [0.04, 0.42, 0.04], "#3d4747", [Math.PI / 2, 0, 0]));
  },
  plyo() {
    slab([0, 0.225, 0.5], [0.42, 0.45, 0.42], "#a98250");
    slab([0, 0.3, 0.71], [0.18, 0.18, 0.01], "#7c5f3a");
    slab([0.75, 0.165, 0.55], [0.3, 0.33, 0.3], "#c5a373");
  },
  turf() {
    for (let i = 0; i < 8; i++) mv(`jr${i}`, () => slab([-0.6 + i * 0.16, 0.19, 0.6], [0.012, 0.16, 0.012], "#c9603f", Y));
  },
  bag() {
    post(0, 1.15, 1.95, 0.08);
    slab([0, 1.92, 0.84], [0.06, 0.06, 0.62]);
    slab([0, 0.03, 1.15], [0.5, 0.05, 0.5]);
    mv("bag", () => cyl([0, 1.05, 0.52], [0.15, 0.8, 0.15], PAD));
    mv("chain", () => slab([0, 1.65, 0.52], [0.012, 0.4, 0.012], STEEL));
  },
  treadmill() {
    slab([0, 0.2, 0.0], [0.56, 0.14, 1.3], FRAME);
    slab([0, 0.272, 0.0], [0.46, 0.006, 1.24], RUBBER);
    for (const s of [-1, 1]) {
      slab([s * 0.26, 0.6, 0.55], [0.04, 0.8, 0.04], FRAME, [0.25, 0, 0]);
      slab([s * 0.26, 0.92, 0.38], [0.03, 0.03, 0.4], STEEL);
    }
    box([0, 1.02, 0.62], [0.5, 0.1, 0.18], PAD2, [-0.5, 0, 0]);
    for (let i = 0; i < 3; i++) mv(`belt${i}`, () => slab([0, 0.277, -0.5 + i * 0.4], [0.44, 0.004, 0.05], "#3d4747"));
  },
  bike() {
    box([0, 0.6, -0.12], [0.16, 0.05, 0.24], RUBBER);
    rod([0, 0.1, -0.2], [0, 0.58, -0.12], 0.025, FRAME, "slab");
    rod([0, 0.1, 0.35], [0, 0.9, 0.3], 0.025, FRAME, "slab");
    slab([0, 0.9, 0.33], [0.36, 0.03, 0.04], STEEL);
    slab([0, 0.08, 0.06], [0.1, 0.06, 0.8]);
    cyl([0, 0.36, 0.33], [0.17, 0.05, 0.17], PAD2, Y);
    cyl([0, 0.36, 0.12], [0.04, 0.16, 0.04], STEEL, Y);
    for (const s of [1, -1]) {
      const n = s > 0 ? "L" : "R";
      mv(`crank${n}`, () => slab([s * 0.08, 0.31, 0.12], [0.02, 0.1, 0.02], STEEL));
      mv(`pedal${n}`, () => slab([s * 0.11, 0.26, 0.12], [0.06, 0.015, 0.09], RUBBER));
    }
  },
  erg() {
    slab([0, 0.27, 0.05], [0.1, 0.05, 1.7], STEEL);
    for (const z of [-0.78, 0.8]) slab([0, 0.13, z], [0.5, 0.06, 0.08]);
    rod([0, 0.1, -0.8], [0, 0.26, -0.75], 0.03, FRAME, "slab");
    cyl([0, 0.5, 0.92], [0.22, 0.12, 0.22], RUBBER, Y);
    slab([0, 0.3, 0.85], [0.1, 0.42, 0.1], FRAME);
    for (const s of [-1, 1]) slab([s * 0.07, 0.3, 0.5], [0.08, 0.03, 0.16], RUBBER, [-0.6, 0, 0]);
    mv("seat", () => box([0, 0.315, 0.1], [0.24, 0.05, 0.22], RUBBER));
    mv("handle", () => cyl([0, 0.5, 0.78], [0.016, 0.26, 0.016], RUBBER, Y));
    mv("chain", () => slab([0, 0.5, 0.82], [0.008, 0.008, 0.1], CHROME));
  },
  climber() {
    for (const s of [-1, 1]) {
      slab([s * 0.3, 0.55, 0.35], [0.05, 0.9, 0.05], FRAME, [0.25, 0, 0]);
      slab([s * 0.24, 0.92, 0.17], [0.03, 0.03, 0.4], STEEL);
    }
    slab([0, 0.25, 0.34], [0.5, 0.5, 0.2], FRAME, [0.5, 0, 0]);
    slab([0, 0.03, 0.15], [0.7, 0.05, 0.8]);
    box([0, 1.0, 0.48], [0.4, 0.08, 0.14], PAD2, [-0.5, 0, 0]);
    for (let i = 0; i < 3; i++) mv(`step${i}`, () => slab([0, 0.2 + i * 0.12, 0.08 + i * 0.1], [0.5, 0.03, 0.18], RUBBER));
  },
  mata() {
    floorMat(0, 0, "#4f86a0");
  },
  matb() {
    floorMat(0, -0.15, "#7a5578");
    mv("ball", () => cyl([0.55, 0.17, -0.75], [0.1, 0.18, 0.1], "#c98a4b"));
  },
  stretch() {
    floorMat(0, 0, "#c98a4b");
    box([0.95, 0.75, -0.42], [0.8, 1.2, 0.1], "#567469");
    slab([0.95, 0.06, -0.38], [0.84, 0.1, 0.2], FRAME);
  },
};

/** A seat with a back pad tipped up `incline` (an adjustable bench). */
function adjBench(incline = 0.35) {
  box([0, 0.42, 0.28], [0.32, 0.07, 0.42]);
  box([0, 0.47, -0.22], [0.32, 0.07, 0.62], PAD, [incline, 0, 0]);
  for (const z of [0.4, -0.45]) {
    slab([0, 0.02, z], [0.4, 0.04, 0.06]);
    slab([0, 0.19, z], [0.05, 0.32, 0.05]);
  }
  slab([0, 0.35, 0], [0.06, 0.05, 0.9]);
}
const dbPair = (x: number, y: number, z: number, c = PLATE) => {
  slab([x, y, z], [0.2, 0.025, 0.025], CHROME);
  for (const s of [-1, 1]) slab([x + s * 0.075, y, z], [0.05, 0.08, 0.08], c);
};
/** What fills the floor between the stations (GYM_DECOR), all static. */
const DECOR: Record<string, () => void> = {
  rack2() {
    slab([0, 0.155, 0], [1.3, 0.03, 1.2], WOOD);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) post(sx * 0.45, sz * 0.4, 1.75, 0.06);
      slab([sx * 0.45, 1.72, 0], [0.06, 0.06, 0.86]);
      cyl([sx * 0.58, 1.0, 0.36], [0.15, 0.05, 0.15], PLATE, Y);
    }
    for (const z of [-0.4, 0.4]) slab([0, 1.72, z], [0.96, 0.06, 0.06]);
    cyl([0, 1.0, 0.36], [0.018, 1.45, 0.018], CHROME, Y);
  },
  plates() {
    cyl([0, 0.03, 0], [0.24, 0.05, 0.24], FRAME);
    slab([0, 0.45, 0], [0.05, 0.85, 0.05], STEEL);
    for (let i = 0; i < 3; i++) {
      const r = 0.15 - i * 0.03;
      cyl([0, 0.25 + i * 0.22, 0.07], [r, 0.04, r], i === 1 ? "#a44b35" : PLATE, AXIS_Z);
      cyl([0, 0.25 + i * 0.22, -0.07], [r, 0.04, r], PLATE, AXIS_Z);
    }
  },
  kbshelf() {
    for (const y of [0.25, 0.55]) slab([0, y, 0], [1.2, 0.03, 0.4], FRAME);
    for (const s of [-1, 1]) post(s * 0.58, 0, 0.58, 0.04);
    for (let i = 0; i < 4; i++)
      for (const y of [0.27, 0.57]) cyl([-0.42 + i * 0.28, y + 0.07, 0], [0.07, 0.12, 0.07], (i + (y > 0.4 ? 1 : 0)) % 2 ? "#a44b35" : PLATE);
  },
  dbrack2() {
    for (const s of [-1, 1]) post(s * 0.8, 0, 0.62, 0.05);
    slab([0, 0.44, 0.08], [1.7, 0.03, 0.24], FRAME, [-0.25, 0, 0]);
    for (let i = 0; i < 5; i++) dbPair(-0.6 + i * 0.3, 0.48, 0.08, i % 2 ? PLATE : "#3d4a4c");
  },
  adj() {
    adjBench();
  },
  smith() {
    for (const s of [-1, 1]) {
      post(s * 0.62, -0.3, 1.9, 0.07);
      post(s * 0.62, 0.3, 1.9, 0.07);
      slab([s * 0.62, 0.03, 0], [0.1, 0.05, 0.9]);
      cyl([s * 0.55, 1.1, 0], [0.012, 1.8, 0.012], CHROME);
      cyl([s * 0.48, 1.1, 0], [0.14, 0.05, 0.14], PLATE, Y);
    }
    slab([0, 1.9, 0], [1.32, 0.07, 0.68]);
    cyl([0, 1.1, 0], [0.018, 1.3, 0.018], CHROME, Y);
    box([0, 0.42, 0], [0.32, 0.07, 1.0], PAD, [0, Math.PI / 2, 0]);
  },
  bench2() {
    bench(-0.62, 0.62);
  },
  locker() {
    slab([0, 0.85, 0], [2.4, 1.7, 0.5], "#46535a");
    for (let i = 1; i < 6; i++) slab([-1.2 + i * 0.4, 0.85, 0.252], [0.015, 1.66, 0.01], FRAME);
    slab([0, 0.85, 0.252], [2.4, 0.015, 0.01], FRAME);
    for (let i = 0; i < 6; i++) slab([-1.04 + i * 0.4, 1.0, 0.26], [0.05, 0.02, 0.01], CHROME);
  },
  cubby() {
    slab([0, 0.6, 0], [2.4, 1.2, 0.45], "#624a36");
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) slab([-1.0 + i * 0.4, 0.22 + j * 0.38, 0.12], [0.3, 0.2, 0.22], (i + j) % 3 ? "#dfe6e2" : "#8c2f2f");
  },
  dbtree() {
    cyl([0, 0.03, 0], [0.3, 0.05, 0.3], FRAME);
    slab([0, 0.6, 0], [0.06, 1.2, 0.06], STEEL);
    for (let j = 0; j < 3; j++) for (const s of [-1, 1]) dbPair(0, 0.4 + j * 0.3, s * 0.12);
  },
  sled() {
    slab([0, 0.1, 0], [0.5, 0.06, 0.7], FRAME);
    for (const s of [-1, 1]) {
      rod([s * 0.2, 0.12, -0.25], [s * 0.2, 1.05, -0.4], 0.02, STEEL, "slab");
      slab([s * 0.22, 0.04, 0], [0.06, 0.06, 0.8], STEEL);
    }
    cyl([0, 0.3, 0.05], [0.02, 0.4, 0.02], CHROME);
    for (let i = 0; i < 2; i++) cyl([0, 0.17 + i * 0.05, 0.05], [0.16 - i * 0.03, 0.04, 0.16 - i * 0.03], PLATE);
  },
  mbshelf() {
    for (const y of [0.2, 0.5]) slab([0, y, 0], [1.2, 0.03, 0.36], FRAME);
    for (const s of [-1, 1]) post(s * 0.58, 0, 0.52, 0.04);
    for (let i = 0; i < 4; i++) for (const y of [0.32, 0.62]) cyl([-0.42 + i * 0.28, y, 0], [0.11, 0.2, 0.11], ["#c98a4b", "#4f86a0", "#7a5578", "#a44b35"][(i + (y > 0.5 ? 2 : 0)) % 4]);
  },
  treadmill2() {
    slab([0, 0.2, 0], [0.56, 0.14, 1.3], FRAME);
    slab([0, 0.272, 0], [0.46, 0.006, 1.24], RUBBER);
    for (const s of [-1, 1]) slab([s * 0.26, 0.6, 0.55], [0.04, 0.8, 0.04], FRAME, [0.25, 0, 0]);
    box([0, 1.02, 0.62], [0.5, 0.1, 0.18], PAD2, [-0.5, 0, 0]);
  },
  elliptical() {
    slab([0, 0.08, 0], [0.5, 0.06, 1.3], FRAME);
    cyl([0, 0.35, -0.5], [0.2, 0.08, 0.2], PAD2, Y);
    for (const s of [-1, 1]) {
      slab([s * 0.12, 0.32, 0.05], [0.12, 0.03, 0.4], RUBBER, [0.2 * s, 0, 0]);
      rod([s * 0.2, 0.3, 0.3], [s * 0.2, 1.25, 0.45], 0.02, STEEL, "slab");
    }
    slab([0, 0.7, 0.5], [0.08, 1.2, 0.08], FRAME);
    box([0, 1.15, 0.52], [0.3, 0.08, 0.14], PAD2, [-0.5, 0, 0]);
  },
  bike2() {
    box([0, 0.6, -0.12], [0.16, 0.05, 0.24], RUBBER);
    rod([0, 0.1, -0.2], [0, 0.58, -0.12], 0.025, FRAME, "slab");
    rod([0, 0.1, 0.35], [0, 0.9, 0.3], 0.025, FRAME, "slab");
    slab([0, 0.9, 0.33], [0.36, 0.03, 0.04], STEEL);
    slab([0, 0.08, 0.06], [0.1, 0.06, 0.8]);
    cyl([0, 0.36, 0.33], [0.17, 0.05, 0.17], PAD2, Y);
  },
  fountain() {
    slab([0, 0.45, 0], [0.34, 0.9, 0.3], STEEL);
    slab([0, 0.92, 0.04], [0.42, 0.06, 0.36], CHROME);
    cyl([0, 0.97, 0.08], [0.02, 0.06, 0.02], FRAME);
  },
  mats() {
    for (const x of [-0.45, 0.45]) slab([x, 0.155, 0], [0.62, 0.03, 1.5], x < 0 ? "#4f86a0" : "#c98a4b");
    for (const z of [-0.2, 0.2]) cyl([0, 0.24, z], [0.07, 0.4, 0.07], "#2b3134", Y);
  },
};

/** The gym floor that is not a station: the mirror and free-weight mats. */
function room() {
  for (const [kind, x, z, q] of GYM_DECOR) k.at(x, z, (q * Math.PI) / 2, DECOR[kind]);
  // Mirrors between the back wall's pillars, over the free-weight row.
  for (const x of [-4.12, 4.12]) {
    slab([x, 1.45, -19.25], [7.4, 1.7, 0.05], "#a6c4c0");
    slab([x, 0.58, -19.22], [7.5, 0.06, 0.08], FRAME);
    slab([x, 2.32, -19.22], [7.5, 0.06, 0.08], FRAME);
  }
}

let built: GymBuild | null = null;
/** Build once (pure data; the view makes the meshes). */
export function buildGym(): GymBuild {
  if (built) return built;
  k = new Kit();
  moving.length = 0;
  const all: Record<string, Record<string, Part>> = {};
  room();
  for (const s of GYM_STATIONS) {
    parts = {};
    k.at(s.x, s.z, s.heading, BUILD[s.id]);
    all[s.id] = parts;
  }
  const byShape = (list: Piece[]) => {
    const out = { box: [], slab: [], cyl: [], ball: [], cone: [] } as Record<Shape, Piece[]>;
    for (const p of list) out[p.shape].push(p);
    return out;
  };
  // One list per shape: what stands still first, the implements after.
  const pieces = byShape([...k.statics, ...moving]);
  for (const station of Object.values(all))
    for (const part of Object.values(station)) part.i = pieces[part.shape].indexOf(part.rest);
  built = { pieces, parts: all };
  return built;
}
export const stationOf = (id: string): GymStation => gymStation(id)!;

// --- live placement ---------------------------------------------------------
const dummy = new THREE.Object3D();
dummy.rotation.order = "YXZ";
const UP = new THREE.Vector3(0, 1, 0),
  q = new THREE.Quaternion(),
  d = new THREE.Vector3(),
  sc = new THREE.Vector3();
/** The rest matrix of a part (its rack). */
export function restMatrix(part: Part, out: THREE.Matrix4) {
  const p = part.rest;
  dummy.position.set(p.p[0], p.p[1], p.p[2]);
  dummy.rotation.set(p.r[0], p.r[1], p.r[2]);
  dummy.scale.set(p.s[0], p.s[1], p.s[2]);
  dummy.updateMatrix();
  return out.copy(dummy.matrix);
}
/** Place a part centred at `at`, its long (y) axis along `axis`. */
export function placeAlong(part: Part, at: THREE.Vector3, axis: THREE.Vector3, out: THREE.Matrix4, length?: number) {
  const s = part.rest.s;
  q.setFromUnitVectors(UP, d.copy(axis).normalize());
  sc.set(s[0], length ?? s[1], s[2]);
  return out.compose(at, q, sc);
}
/** Stretch a part between two points. */
export function placeSpan(part: Part, a: THREE.Vector3, b: THREE.Vector3, out: THREE.Matrix4) {
  span.subVectors(b, a);
  mid.addVectors(a, b).multiplyScalar(0.5);
  return placeAlong(part, mid, span, out, Math.max(1e-3, span.length()));
}
const mid = new THREE.Vector3(),
  span = new THREE.Vector3();
/** Place a part at its rest orientation, moved to `at` (and turned by `yaw`). */
export function placeAt(part: Part, at: THREE.Vector3, out: THREE.Matrix4, yaw = 0, pitch = 0, roll = 0) {
  const p = part.rest;
  dummy.position.copy(at);
  dummy.rotation.set(p.r[0] + pitch, p.r[1] + yaw, p.r[2] + roll);
  dummy.scale.set(p.s[0], p.s[1], p.s[2]);
  dummy.updateMatrix();
  return out.copy(dummy.matrix);
}
