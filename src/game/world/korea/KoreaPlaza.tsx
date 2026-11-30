import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { registerInteractables } from "../../core/interactables";
import { koreaPropItems, plazaFx } from "./koreaProps";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { KOREA_LANDMARKS } from "../../core/koreaLandmarks";
import { KOREA_FILL, PLAZA } from "../../core/koreaPlaza";
import { activeNpcCrowd } from "../../core/npcState";
import { runtime } from "../../core/store";
import { useWorldActive } from "../../engine/active";
import { NaturalTrees, type TreePlacement } from "../TreeArt";
import { WorldSceneryParts, type SceneryPart } from "../WorldSceneryParts";
import { KOREA_GROUNDS, KOREA_PUBLIC_TREES } from "../KoreaPublicGrounds";
import { KOREA_PARK_BENCHES, KOREA_PARK_TREES } from "../KoreaWorldEnvironment";
import { POND } from "../../core/pond";
import { sculptedMaterial } from "../Surface";
import { cloudGeometry, cloudLikeMaterial } from "../env/Clouds";
import { makeParts, type V3 } from "./kit";
import { LIGHT, SignBuilder, signMaterial, windowLight } from "./signs";

/**
 * The square around King Sejong as a lived-in Seoul plaza (own chunk): tree
 * planters with timber ledges, a floor fountain, lamps with festival banners,
 * kiosks, flower beds, a ring sculpture, a busker's pitch, paving inlays,
 * pigeons and the dog walker's dog. Static pieces are instanced scenery
 * parts; the jets, pigeons and dog are three instanced meshes on the
 * scenery material (no new programs). Layout: core/koreaPlaza.
 */
/* ----------------------------------- the public grounds (all Korea) */
const grounds = KOREA_GROUNDS.map(({ name, color, outline }) => {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return { name, geometry, color };
});
const groundParts: SceneryPart[] = [];
function tile(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
) {
  groundParts.push({ p: [x, y, z], s: [w, h, d], c, shape: "block" });
}

for (const x of [-31.2, -16.2, -7.4])
  tile(x, 0.191, -1, 0.18, 0.022, 20, "#d5c2ab");
for (const z of [-8.6, 5.4, 9.2])
  tile(-19, 0.192, z, 24, 0.022, 0.18, "#cfbda6");
for (let i = 0; i < 14; i++) {
  const x = 9 + i * 2.85;
  tile(x, 0.19, -11.5, 2.78, 0.026, 1.35, i % 4 ? "#c5a38b" : "#cfac8e");
  tile(x, 0.19, 9.7, 2.78, 0.026, 1.15, "#c5a38b");
}

// Stop just short of the water; the deck joins the two west bank approaches.
const [pondX, pondZ] = [POND.x, POND.z];
tile(pondX - 4, 0.196, pondZ - 5.2, 13.2, 0.105, 2, "#886e55");
tile(pondX - 9.6, 0.196, pondZ - 0.4, 2, 0.105, 9.6, "#886e55");
for (let i = 0; i < 22; i++)
  tile(
    pondX - 10.3 + i * 0.6,
    0.252,
    pondZ - 5.2,
    0.07,
    0.014,
    1.95,
    "#6f5a49",
  );
for (let i = 0; i < 16; i++)
  tile(pondX - 9.6, 0.252, pondZ - 4.8 + i * 0.6, 1.95, 0.014, 0.07, "#6f5a49");
for (let i = 0; i < 9; i++) {
  const a = 1.15 + i * 0.77;
  const x = pondX + Math.cos(a) * (4.5 + (i % 3) * 0.36);
  const z = pondZ + Math.sin(a) * (2.65 + (i % 2) * 0.45);
  groundParts.push({
    p: [x, 0.3, z],
    s: [0.8, 0.035, 0.67],
    c: "#638657",
    shape: "column",
  });
  if (i % 2 === 0)
    groundParts.push({
      p: [x, 0.4, z],
      s: [0.26, 0.2, 0.26],
      c: "#d7a1a6",
      shape: "rock",
    });
}


// The south-bank park: benches, and grasses round each tree.
for (const [x, z] of KOREA_PARK_BENCHES) {
  for (const dx of [-1.2, 1.2])
    groundParts.push({ p: [x + dx, 0.55, z], s: [0.14, 0.85, 0.7], c: "#627870", shape: "block" });
  for (let j = 0; j < 4; j++)
    groundParts.push({ p: [x, 0.92, z - 0.3 + j * 0.2], s: [3.2, 0.12, 0.15], c: "#a68c64", shape: "block" });
  for (let j = 0; j < 3; j++)
    groundParts.push({ p: [x, 1.2 + j * 0.18, z + 0.43], s: [3.2, 0.13, 0.12], c: "#a68c64", shape: "block" });
}
KOREA_PARK_TREES.forEach(({ p: [x, , z] }, i) => {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + i;
    groundParts.push({
      p: [x + Math.cos(a), 0.48, z + Math.sin(a)],
      s: [0.055, 0.7, 0.11],
      r: [0.3 * Math.cos(a), a, 0.3 * Math.sin(a)],
      c: "#8a9965",
      shape: "block",
    });
    groundParts.push({ p: [x + Math.cos(a), 0.8, z + Math.sin(a)], s: [0.09, 0.25, 0.09], c: "#b8aa7e", shape: "column" });
  }
});

/* ------------------------------------------------- the Sejong plaza */
const G = 0.2;
const { parts, add } = makeParts();
const signs = new SignBuilder();
const trees: TreePlacement[] = [];
const FLOWERS = ["#e58aa6", "#f2d36b", "#f4efe6", "#d9534f", "#b78ad8"];
const slab = (x: number, z: number, w: number, d: number, c: string, y = 0.188) =>
  add([x, y, z], [w, 0.014, d], c, "block");

// Paving: a darker checker on the west square, the statue's axis as a
// granite strip with bronze year plates, inlaid rings round statue and jets.
for (let i = 0; i < 4; i++)
  for (let j = 0; j < 11; j++)
    if ((i + j) % 2) slab(-30.6 + i * 1.6, -12 + j * 1.6, 1.5, 1.5, "#ad9c8a");
for (const [z0, z1] of [
  [-12.4, -4.4],
  [-0.7, 3.85],
]) {
  slab(-18.8, (z0 + z1) / 2, 0.5, z1 - z0, "#8f8577", 0.19);
  for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) slab(-18.8, z, 0.28, 0.28, "#b39252", 0.196);
}
/** Floor fountain: jets in the paving south of the statue (walk-through). */
const F = { x: -18.8, z: 5.6, cols: 5, rows: 3, gap: 0.9 };
for (const [x, z, d] of [
  [-18.8, -2.4, 8.6],
  [F.x, F.z, 6.6],
] as const)
  add([x, 0.19, z], [d, d, 0.05], "#dccbb3", "ring", [Math.PI / 2, 0, 0]);
// Wet paving: darker, with a cooler sheen where the jets fall back.
slab(F.x, F.z, F.cols * F.gap + 0.8, F.rows * F.gap + 0.8, "#6f7b80", 0.191);
slab(F.x, F.z, F.cols * F.gap + 1.5, F.rows * F.gap + 1.5, "#838a8b", 0.1895);
const JETS: [number, number][] = [];
for (let r = 0; r < F.rows; r++)
  for (let c = 0; c < F.cols; c++) {
    const x = F.x + (c - (F.cols - 1) / 2) * F.gap,
      z = F.z + (r - (F.rows - 1) / 2) * F.gap;
    JETS.push([x, z]);
    add([x, 0.2, z], [0.14, 0.012, 0.14], "#4a5257", "column");
  }

// Flower beds: flanking the jets and along the statue's sides.
function bed(x: number, z: number, w: number, d: number, seed: number) {
  // Ankle-high: under the walker's knees (tests/walkSolids open pass).
  add([x, G + 0.03, z], [w, 0.1, d], "#9d958a");
  add([x, G + 0.075, z], [w - 0.14, 0.02, d - 0.14], "#5b4a38", "block");
  const n = Math.round(Math.max(w, d) / 0.3);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n - 0.5;
    const along = w > d;
    const off = (((k * 7 + seed) % 3) - 1) * 0.12;
    add(
      [x + (along ? t * (w - 0.2) : off), G + 0.095, z + (along ? off : t * (d - 0.2))],
      [0.11, 0.045, 0.11],
      FLOWERS[(k + seed) % FLOWERS.length],
      "rock",
    );
  }
}
bed(F.x - 3, F.z, 0.7, 2.8, 0);
bed(F.x + 3, F.z, 0.7, 2.8, 2);
bed(-21.5, -2.4, 0.6, 3, 1);
bed(-16.1, -2.4, 0.6, 3, 3);

// Tree planters: granite, timber ledge all round, flowers under the tree.
PLAZA.planters.forEach(([x, z], i) => {
  slab(x, z, 2.4, 2.4, "#968b7e", 0.19);
  add([x, G + 0.25, z], [1.6, 0.5, 1.6], "#aaa298");
  for (const s of [-1, 1]) {
    add([x, G + 0.53, z + s * 0.79], [1.8, 0.07, 0.24], "#a4794f", "block");
    add([x + s * 0.79, G + 0.53, z], [0.24, 0.07, 1.34], "#a4794f", "block");
  }
  add([x, G + 0.51, z], [1.34, 0.04, 1.34], "#5b4a38", "block");
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26 + i;
    add([x + Math.cos(a) * 0.45, G + 0.57, z + Math.sin(a) * 0.45], [0.16, 0.12, 0.16], FLOWERS[(k + i) % 5], "rock");
  }
  trees.push({ p: [x, G + 0.5, z], size: 0.72 + (i % 3) * 0.05, variant: 1 + (i % 2) });
});

// Lamps: a granite plinth, a twin-headed arm and two festival banners.
PLAZA.lamps.forEach(([x, z], i) => {
  add([x, G + 0.3, z], [0.4, 0.6, 0.4], "#5d6268");
  add([x, G + 2.1, z], [0.09, 3, 0.09], "#4a5058", "column");
  add([x, G + 3.6, z], [1.1, 0.06, 0.08], "#4a5058", "block");
  for (const s of [-1, 1]) {
    add([x + s * 0.5, G + 3.48, z], [0.3, 0.2, 0.3], "#3b4046");
    add([x + s * 0.5, G + 3.33, z], [0.22, 0.1, 0.22], "#f3ead2", "block");
    for (const r of [0, Math.PI / 2])
      signs.quad(x + s * 0.5 + Math.sin(r) * 0.115, G + 3.33, z + Math.cos(r) * 0.115, 0.2, 0.08, r, "white", "#ffe6b0", windowLight(1));
    const c = (i + (s > 0 ? 1 : 0)) % 2 ? "#2f5fa8" : "#c8463a";
    add([x + s * 0.25, G + 2.35, z + 0.07], [0.38, 0.95, 0.03], c, "block");
    add([x + s * 0.25, G + 2.45, z + 0.09], [0.16, 0.16, 0.02], "#f1ede4", "column", [Math.PI / 2, 0, 0]);
  }
  add([x, G + 2.85, z + 0.07], [0.7, 0.04, 0.04], "#4a5058", "block");
});

// Kiosks, all serving south (+z), toward the camera.
type Box = readonly [number, number, number, number];
function kiosk([x, z, w, d]: Box, body: string, roof: string) {
  add([x, G + 0.05, z], [w + 0.1, 0.1, d + 0.1], "#6e6a64", "block");
  add([x, G + 1.05, z], [w, 1.9, d], body);
  add([x, G + 2.07, z], [w + 0.3, 0.14, d + 0.3], roof);
  add([x, G + 0.95, z + d / 2 + 0.12], [w * 0.8, 0.06, 0.26], "#b98c5a", "block");
  signs.quad(x, G + 1.35, z + d / 2 + 0.006, w * 0.7, 0.6, 0, "white", "#e9d9b8", windowLight(1));
}
{
  const c = PLAZA.coffee,
    [x, z, , d] = c;
  kiosk(c, "#2f5d4f", "#e9e1d0");
  for (let k = 0; k < 6; k++)
    add([x - 1 + 0.2 + k * 0.32, G + 1.82, z + d / 2 + 0.3], [0.32, 0.05, 0.62], k % 2 ? "#2f5d4f" : "#efe6d4", "block", [0.38, 0, 0]);
  add([x, G + 2.44, z], [1.2, 0.42, 0.08], "#3a2c26", "block");
  signs.quad(x, G + 2.44, z + 0.045, 1.1, 0.36, 0, "cafe", "#ffffff", LIGHT.sign);
  for (let k = 0; k < 3; k++) add([x - 0.4 + k * 0.4, G + 1.04, z + d / 2 + 0.12], [0.07, 0.12, 0.07], "#f4efe6", "column");
}
{
  const c = PLAZA.info,
    [x, z, w, d] = c;
  kiosk(c, "#eceae4", "#2f68b0");
  add([x, G + 1.86, z], [w + 0.02, 0.18, d + 0.02], "#2f68b0", "block");
  add([x, G + 2.42, z + 0.06], [0.5, 0.5, 0.06], "#2f68b0", "block");
  add([x, G + 2.56, z + 0.1], [0.09, 0.09, 0.02], "#ffffff", "block");
  add([x, G + 2.35, z + 0.1], [0.09, 0.22, 0.02], "#ffffff", "block");
  signs.quad(x + w / 2 + 0.006, G + 1.15, z, 0.9, 1.1, Math.PI / 2, "ad", "#ffffff", LIGHT.sign);
  for (let k = 0; k < 4; k++) add([x - w / 2 - 0.06, G + 0.7 + k * 0.22, z - 0.3 + (k % 2) * 0.3], [0.08, 0.18, 0.24], FLOWERS[k], "block");
}
{
  const c = PLAZA.news,
    [x, z, w, d] = c;
  kiosk(c, "#8a3b2e", "#3d4852");
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 5; k++)
      add(
        [x - w / 2 + 0.2 + k * 0.27, G + 0.45 + row * 0.24, z + d / 2 + 0.05],
        [0.22, 0.2, 0.03],
        ["#e9c46a", "#d9534f", "#3c6fa8", "#f4efe6", "#5f9e6e"][(k + row * 2) % 5],
        "block",
        [-0.2, 0, 0],
      );
  signs.quad(x - w / 2 - 0.006, G + 1.15, z, 0.8, 1.1, -Math.PI / 2, "ad", "#ffffff", LIGHT.sign);
}

// The ring sculpture: a spiral of taegeuk-coloured hoops on a granite drum.
{
  const [x, z] = PLAZA.art;
  add([x, G + 0.25, z], [0.7, 0.5, 0.7], "#7f7a73", "column");
  const colors = ["#c8463a", "#2f5fa8", "#f1ede4", "#e0a83a"];
  for (let i = 0; i < 12; i++) {
    const a = i * 0.62;
    const s = 1.25 - i * 0.04;
    add(
      [x + Math.cos(a) * 0.22, G + 0.75 + i * 0.3, z + Math.sin(a) * 0.22],
      [s, s, 5],
      colors[i % 4],
      "ring",
      [Math.PI / 2 + Math.sin(a) * 0.35, a, Math.cos(a) * 0.35],
    );
  }
}

// The busker's pitch: a low timber stage, upturned buckets, an amp, a case.
{
  const [x, z] = PLAZA.stage;
  add([x, 0.205, z], [1.5, 0.03, 1.5], "#7a6250", "column");
  ["#3c6fa8", "#e0a83a", "#c8463a"].forEach((c, k) =>
    add([x - 0.4 + k * 0.4, G + 0.21, z - 0.6], [0.3, 0.42, 0.3], c, "column"),
  );
  add([x + 0.55, G + 0.24, z - 0.55], [0.32, 0.46, 0.26], "#2a2d31");
  add([x, G + 0.03, z - 1.25], [0.8, 0.06, 0.32], "#3a2c26", "block");
  add([x, G + 0.065, z - 1.25], [0.7, 0.01, 0.24], "#a8323a", "block");
}

// The pocket park on the grey square by the bulletin board (PLAZA.pocket).
{
  const P = PLAZA.pocket;
  // Street trees in cast-iron grates, a ring of mondo grass round each.
  P.grates.forEach(([x, z], i) => {
    add([x, 0.215, z], [1.5, 0.02, 1.5], "#3d4144", "block");
    for (let k = -2; k <= 2; k++) {
      add([x + k * 0.26, 0.228, z], [0.05, 0.012, 1.3], "#565b5e", "block");
      add([x, 0.229, z + k * 0.26], [1.3, 0.012, 0.05], "#565b5e", "block");
    }
    add([x, 0.24, z], [0.62, 0.03, 0.62], "#5b4a38", "column");
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + i;
      add([x + Math.cos(a) * 0.36, 0.28, z + Math.sin(a) * 0.36], [0.2, 0.1, 0.2], "#5d7d4a", "rock");
    }
    trees.push({ p: [x, 0.22, z], size: 0.66 + (i % 2) * 0.06, variant: 2 - (i % 2) });
  });
  // Box planters of clipped boxwood with a granite rim.
  P.planters.forEach(([x, z, w, d], i) => {
    add([x, G + 0.22, z], [w, 0.44, d], "#9d958a");
    add([x, G + 0.45, z], [w + 0.08, 0.05, d + 0.08], "#b3ab9e", "block");
    const n = Math.round(Math.max(w, d) / 0.42);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n - 0.5;
      add(
        [x + (w > d ? t * (w - 0.3) : 0), G + 0.6, z + (w > d ? 0 : t * (d - 0.3))],
        [0.42, 0.34 + ((k + i) % 2) * 0.06, 0.42],
        (k + i) % 3 ? "#4f7340" : "#5d8549",
        "rock",
      );
    }
  });
  // A flower bed between the flag and the south bench's walk.
  bed(2.7, 6.6, 2.6, 0.7, 4);
  bed(-5.8, 0, 0.7, 2.2, 1);
  // Lamps: a slim park post with a lantern head.
  for (const [x, z] of P.lamps) {
    add([x, G + 0.12, z], [0.32, 0.24, 0.32], "#5d6268");
    add([x, G + 1.7, z], [0.08, 3, 0.08], "#3b4046", "column");
    add([x, G + 3.25, z], [0.36, 0.32, 0.36], "#3b4046");
    add([x, G + 3.08, z], [0.28, 0.2, 0.28], "#f3ead2", "block");
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      signs.quad(x + Math.sin(r) * 0.142, G + 3.08, z + Math.cos(r) * 0.142, 0.24, 0.17, r, "white", "#ffe6b0", windowLight(1));
    add([x, G + 3.46, z], [0.46, 0.06, 0.46], "#3b4046", "block");
  }
  // The janggi table: a stone table with the board inlaid, two stools, and
  // a game in progress (red Han and green Cho pieces).
  {
    const [x, z] = P.janggi;
    add([x, G + 0.32, z], [0.32, 0.64, 0.32], "#9d958a", "column");
    add([x, G + 0.68, z], [0.86, 0.08, 0.86], "#b3ab9e", "block");
    add([x, G + 0.725, z], [0.62, 0.012, 0.68], "#d8b878", "block");
    for (let k = 0; k < 9; k++) add([x - 0.28 + k * 0.07, G + 0.733, z], [0.008, 0.004, 0.64], "#6b4b2a", "block");
    for (let k = 0; k < 10; k++) add([x, G + 0.733, z - 0.315 + k * 0.07], [0.57, 0.004, 0.008], "#6b4b2a", "block");
    for (const s of [-1, 1]) {
      add([x + s * 0.78, G + 0.2, z], [0.34, 0.4, 0.34], "#9d958a", "column");
      add([x + s * 0.78, G + 0.41, z], [0.4, 0.04, 0.4], "#b3ab9e", "column");
      for (let k = 0; k < 7; k++)
        add([x + s * (0.2 - (k % 2) * 0.07), G + 0.745, z - 0.27 + k * 0.09], [0.05, 0.02, 0.05], s < 0 ? "#3f8a5a" : "#c8463a", "column");
    }
  }
  // Two vending machines, lit fronts toward the walk.
  {
    const [x, z] = P.vending;
    [
      ["#c8463a", -0.46],
      ["#2f68b0", 0.46],
    ].forEach(([c, dx]) => {
      const vx = x + (dx as number);
      add([vx, G + 0.92, z], [0.86, 1.84, 0.66], c as string);
      add([vx, G + 1.86, z], [0.9, 0.06, 0.7], "#e9e5dc", "block");
      signs.quad(vx - 0.1, G + 1.25, z + 0.335, 0.56, 0.8, 0, "white", "#f2f6f8", windowLight(1));
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 4; k++)
          add([vx - 0.3 + k * 0.135, G + 0.98 + r * 0.24, z + 0.345], [0.07, 0.14, 0.02], ["#e9c46a", "#f4efe6", "#5f9e6e", "#d9534f"][(k + r) % 4], "block");
      add([vx + 0.3, G + 1.2, z + 0.34], [0.12, 0.42, 0.02], "#3a3f45", "block");
      add([vx - 0.1, G + 0.45, z + 0.34], [0.52, 0.14, 0.03], "#2a2d31", "block");
    });
  }
  // A granite drinking fountain with a steel bowl.
  {
    const [x, z] = P.fountain;
    add([x, G + 0.42, z], [0.34, 0.84, 0.34], "#a39a87", "column");
    add([x, G + 0.88, z], [0.5, 0.08, 0.5], "#c9cfd2", "column");
    add([x, G + 0.86, z], [0.38, 0.06, 0.38], "#7d8a92", "column");
    add([x + 0.06, G + 0.95, z], [0.04, 0.08, 0.04], "#c9cfd2", "column");
    add([x, 0.215, z], [0.9, 0.02, 0.9], "#8e8b85", "column");
  }
  // Bins: separate recycling, a grey body with coloured lids.
  for (const [x, z] of P.bins) {
    add([x, G + 0.38, z], [0.4, 0.76, 0.4], "#6c7380", "column");
    add([x - 0.06, G + 0.78, z], [0.2, 0.05, 0.38], "#3f8a5a", "block");
    add([x + 0.1, G + 0.78, z], [0.18, 0.05, 0.38], "#2f68b0", "block");
  }
  // A paper bag of rice on the south bench, beside the grandmother.
  add([-2.05, 0.95, 3.45], [0.16, 0.2, 0.12], "#d8c29a", "block");
}

// Korea's emptier corners (KOREA_FILL): Models.Bench-sized benches (their
// seats: core/seatPlaces), park lamps, street trees in grass rings and
// picnic mats.
{
  const F2 = KOREA_FILL;
  F2.trees.forEach(([x, z], i) => {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + i;
      add([x + Math.cos(a) * 0.55, 0.26, z + Math.sin(a) * 0.55], [0.3, 0.14, 0.3], k % 2 ? "#6f8a4f" : "#5d7d4a", "rock");
    }
    trees.push({ p: [x, G, z], size: 0.78 + (i % 3) * 0.07, variant: i % 3 });
  });
  for (const [x, z, turn] of F2.benches) {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    // Bench-local (lx along the seat, lz front to back, back at +z).
    const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const lx of [-0.6, 0.6]) {
      const [px, pz] = at(lx, 0);
      add([px, G + 0.32, pz], [0.13, 0.65, 0.5], "#576454", "block", [0, turn, 0]);
    }
    for (const lz of [-0.2, 0, 0.2]) {
      const [px, pz] = at(0, lz);
      add([px, G + 0.65, pz], [1.7, 0.12, 0.16], "#b58b5e", "block", [0, turn, 0]);
    }
    const [bx, bz] = at(0, -0.34);
    add([bx, G + 1.08, bz], [1.7, 0.45, 0.12], "#bd976d", "block", [0, turn, 0]);
  }
  for (const [x, z] of F2.lamps) {
    add([x, G + 0.12, z], [0.32, 0.24, 0.32], "#5d6268");
    add([x, G + 1.7, z], [0.08, 3, 0.08], "#3b4046", "column");
    add([x, G + 3.25, z], [0.36, 0.32, 0.36], "#3b4046");
    add([x, G + 3.08, z], [0.28, 0.2, 0.28], "#f3ead2", "block");
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      signs.quad(x + Math.sin(r) * 0.142, G + 3.08, z + Math.cos(r) * 0.142, 0.24, 0.17, r, "white", "#ffe6b0", windowLight(1));
    add([x, G + 3.46, z], [0.46, 0.06, 0.46], "#3b4046", "block");
  }
  F2.shrubs.forEach(([x, z], i) => {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.4 + i;
      const r = k ? 0.38 : 0;
      add([x + Math.cos(a) * r, G + 0.3 + (k ? 0 : 0.12), z + Math.sin(a) * r], [0.62, 0.52, 0.62], k % 2 ? "#4f7340" : "#5d8549", "rock");
    }
  });
  F2.mats.forEach(([x, z], i) => {
    add([x, G + 0.015, z], [2.2, 0.02, 1.6], i ? "#3c6fa8" : "#d9534f", "block", [0, 0.3 + i, 0]);
    add([x + 0.4, G + 0.12, z + 0.2], [0.42, 0.2, 0.3], "#b98c5a", "block", [0, 0.3 + i, 0]);
  });
}

const signGeometry = signs.geometry();
const motionMaterial = sculptedMaterial({ roughness: 0.88 });
const column = new THREE.CylinderGeometry(0.8, 1, 1, 10);
const rock = new THREE.IcosahedronGeometry(1, 1);
const box = new THREE.BoxGeometry();

/* --------------------------------------------------- moving pieces */
/** Two flocks: by the statue, and at the pocket park's grandmother's feet. */
const FLOCKS = [
  { at: [-13.6, -6.6] as const, from: 0, n: 9, lift: 0, away: 0 },
  { at: PLAZA.pocket.pigeons, from: 9, n: 7, lift: 0, away: 0 },
];
const N_PIGEONS = 16;
/** Droplets per jet, falling back round it. */
const DROPS_PER = 3;
const DROPS = JETS.length * DROPS_PER;
const DOG = 9;
const o = new THREE.Object3D(),
  tint = new THREE.Color();
function place(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) {
  o.position.set(x, y, z);
  o.rotation.set(0, ry, 0);
  o.scale.set(sx, sy, sz);
  o.updateMatrix();
  mesh.setMatrixAt(i, o.matrix);
}
const birds = Array.from({ length: N_PIGEONS }, (_, i) => ({
  a: i * 2.4,
  r: 0.5 + ((i * 37) % 10) / 9,
  phase: i * 1.7,
}));
const dog = { x: NaN, z: NaN, h: 0, stride: 0 };

function PlazaMotion() {
  const jets = useRef<THREE.InstancedMesh>(null);
  const spray = useRef<THREE.InstancedMesh>(null);
  // The river mist's soft sprite material (HanRiverLife): no new program.
  const sprayMaterial = useMemo(() => Object.assign(cloudLikeMaterial(), { opacity: 0.68 }), []);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const dogMesh = useRef<THREE.InstancedMesh>(null);
  const active = useWorldActive();
  const walker = useMemo(() => activeNpcCrowd("korea").find(({ npc }) => npc.id === "dog-walker")?.actor, []);
  useLayoutEffect(() => {
    const paint = (mesh: THREE.InstancedMesh | null, color: (i: number) => string) => {
      if (!mesh) return;
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, tint.set(color(i)));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(jets.current, () => "#d4eef8");
    paint(rocks.current, (i) => (i < DROPS ? "#e4f4fb" : (i - DROPS) % 2 ? "#6c7380" : "#9a9ea6"));
    paint(spray.current, (i) => (i < JETS.length ? "#f2fbff" : "#cfe6ef"));
    paint(dogMesh.current, (i) => (i === DOG - 1 ? "#c8463a" : i >= 3 && i < 7 ? "#9a6a3e" : "#c58a4e"));
  }, []);
  useFrame(({ clock, camera }, delta) => {
    if (!active || !jets.current || !rocks.current || !dogMesh.current || !spray.current) return;
    const t = clock.elapsedTime,
      dt = Math.min(delta, 0.05);
    // Jets: a slow wave rolling across the grid, every few beats a hush.
    // Each is a thin glassy core inside a soft translucent plume (turned to
    // the camera), a splash spreading where it lands and droplets falling
    // back round it.
    // A splash (koreaProps) sends every jet leaping for a few seconds.
    const leap = Math.max(0, Math.min(1, plazaFx.burst - performance.now() / 1000));
    const hush = 0.55 + 0.45 * Math.sin(t * 0.21) + leap * 0.9;
    const sp = spray.current!;
    JETS.forEach(([x, z], i) => {
      const h = 0.15 + hush * (0.55 + 0.55 * Math.sin(t * 2.1 - (i % F.cols) * 0.8 - Math.floor(i / F.cols) * 0.5));
      place(jets.current!, i, x, G + h / 2, z, 0.035, h, 0.035);
      const yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
      place(sp, i, x, G + h * 0.52, z, 0.2 + h * 0.08, h * 2.3, 1, yaw);
      o.position.set(x, G + 0.02, z);
      o.rotation.set(-Math.PI / 2, 0, t * 0.6 + i);
      const splash = 0.45 + h * 0.5;
      o.scale.set(splash, splash * 2, 1);
      o.updateMatrix();
      sp.setMatrixAt(JETS.length + i, o.matrix);
      for (let k = 0; k < DROPS_PER; k++) {
        const s = (t * 1.3 + k / DROPS_PER + i * 0.37) % 1;
        const a = i * 2.1 + k * 2.09;
        const r = 0.05 + s * (0.18 + h * 0.15);
        place(rocks.current!, i * DROPS_PER + k, x + Math.cos(a) * r, G + 0.02 + h * 4 * s * (1 - s), z + Math.sin(a) * r, 0.03, 0.04, 0.03);
      }
    });
    // Pigeons peck round their spot, lift off when the walker comes close
    // and settle again once they have gone.
    const clockNow = performance.now() / 1000;
    for (let f = 0; f < FLOCKS.length; f++) {
      const flock = FLOCKS[f];
      const [px, pz] = flock.at;
      const near = Math.hypot(runtime.x - px, runtime.z - pz) < 3 || clockNow - plazaFx.scatter[f] < 0.3;
      flock.away = near ? 6 : Math.max(0, flock.away - dt);
      flock.lift += ((flock.away > 0 ? 1 : 0) - flock.lift) * (1 - Math.exp(-dt * (flock.away > 0 ? 3 : 0.8)));
      for (let i = flock.from; i < flock.from + flock.n; i++) {
        const b = birds[i];
        const a = b.a + flock.lift * (t * 0.9 + i * 0.3);
        const r = b.r + flock.lift * 2.5;
        const x = px + Math.cos(a) * r,
          z = pz + Math.sin(a) * r;
        const y = G + 0.09 + flock.lift * (2.6 + Math.sin(t * 3 + i) * 0.3);
        const peck = flock.lift < 0.05 ? Math.max(0, Math.sin(t * 4 + b.phase)) ** 6 : 0;
        const h = flock.lift > 0.05 ? a + Math.PI : b.a + Math.sin(t * 0.7 + b.phase) * 1.2;
        const fx = Math.sin(h),
          fz = Math.cos(h);
        place(rocks.current!, DROPS + i * 2, x, y, z, 0.09, 0.08, 0.13, h);
        place(rocks.current!, DROPS + i * 2 + 1, x + fx * 0.12, y + 0.07 - peck * 0.08, z + fz * 0.12, 0.055, 0.055, 0.055);
      }
    }
    // The dog trots at the walker's right hand, on a short red lead.
    const m = dogMesh.current;
    for (const mesh of [jets.current, rocks.current, sp]) mesh.instanceMatrix.needsUpdate = true;
    if (!walker) return;
    const h = walker.heading,
      fx = Math.sin(h),
      fz = Math.cos(h);
    const tx = walker.x + fx * 0.55 + fz * 0.55,
      tz = walker.z + fz * 0.55 - fx * 0.55;
    if (Number.isNaN(dog.x)) [dog.x, dog.z] = [tx, tz];
    const k = 1 - Math.exp(-dt * 4),
      ox = dog.x,
      oz = dog.z;
    dog.x += (tx - dog.x) * k;
    dog.z += (tz - dog.z) * k;
    const moved = Math.hypot(dog.x - ox, dog.z - oz);
    if (moved > 0.002) dog.h = Math.atan2(dog.x - ox, dog.z - oz);
    dog.stride += moved * 9;
    const s = Math.sin(dog.h),
      c = Math.cos(dog.h),
      at = (f: number, r: number): [number, number] => [dog.x + s * f + c * r, dog.z + c * f - s * r];
    place(m, 0, dog.x, G + 0.32, dog.z, 0.2, 0.18, 0.46, dog.h);
    const [hx, hz] = at(0.3, 0);
    place(m, 1, hx, G + 0.46, hz, 0.17, 0.16, 0.18, dog.h);
    const [sx2, sz2] = at(0.42, 0);
    place(m, 2, sx2, G + 0.42, sz2, 0.09, 0.08, 0.1, dog.h);
    const swing = moved > 0.002 ? Math.sin(dog.stride) * 0.06 : 0;
    [
      [0.16, 0.07],
      [0.16, -0.07],
      [-0.16, 0.07],
      [-0.16, -0.07],
    ].forEach(([f, r], i) => {
      const [lx, lz] = at(f + (i % 2 ? swing : -swing) * (i < 2 ? 1 : -1), r);
      place(m, 3 + i, lx, G + 0.12, lz, 0.06, 0.24, 0.06, dog.h);
    });
    const [tlx, tlz] = at(-0.28, 0);
    place(m, 7, tlx, G + 0.42, tlz, 0.04, 0.04, 0.18 + Math.sin(t * 9) * 0.02, dog.h + Math.sin(t * 9) * 0.4);
    // The lead: from the walker's hand to the collar.
    const handX = walker.x + fz * 0.22,
      handZ = walker.z - fx * 0.22;
    const [cx, cz] = at(0.22, 0);
    o.position.set((handX + cx) / 2, G + 0.6, (handZ + cz) / 2);
    o.scale.set(0.018, 0.018, Math.hypot(cx - handX, cz - handZ, 0.36));
    o.rotation.set(0, 0, 0);
    o.lookAt(cx, G + 0.42, cz);
    o.updateMatrix();
    m.setMatrixAt(8, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={jets} args={[column, motionMaterial, JETS.length]} frustumCulled={false} dispose={null} />
      <instancedMesh ref={spray} args={[cloudGeometry, sprayMaterial, JETS.length * 2]} frustumCulled={false} renderOrder={1} dispose={null} />
      <instancedMesh ref={rocks} args={[rock, motionMaterial, DROPS + N_PIGEONS * 2]} frustumCulled={false} castShadow dispose={null} />
      <instancedMesh ref={dogMesh} args={[box, motionMaterial, DOG]} frustumCulled={false} castShadow dispose={null} />
    </>
  );
}

/* ------------------------------------------------------- the statue */
function MonumentPart({
  p,
  s,
  c,
  r,
  shape = "box",
}: {
  p: V3;
  s: V3;
  c: string;
  r?: V3;
  shape?: "box" | "ball" | "column";
}) {
  return (
    <mesh position={p} scale={s} rotation={r} castShadow receiveShadow>
      {shape === "box" && <boxGeometry />}
      {shape === "ball" && <sphereGeometry args={[0.5, 12, 8]} />}
      {shape === "column" && <cylinderGeometry args={[0.4, 0.5, 1, 12]} />}
      <meshStandardMaterial color={c} roughness={0.8} />
    </mesh>
  );
}

function KingSejong({ onVisit }: { onVisit: (x: number, z: number) => void }) {
  const {
    origin: [x, z],
    approach,
  } = KOREA_LANDMARKS.sejong;
  const bronze = "#8c683e";
  return (
    <group
      name="king-sejong-statue"
      position={[x, 0, z]}
      onPointerDown={(event) => {
        event.stopPropagation();
        onVisit(...approach);
      }}
    >
      <MonumentPart p={[0, 0.29, 0]} s={[4.1, 0.28, 3.4]} c="#9e9282" />
      <MonumentPart p={[0, 0.9, 0]} s={[3.35, 1.1, 2.8]} c="#6e6c63" />
      <MonumentPart p={[0, 1.5, 0]} s={[3.55, 0.22, 3]} c="#a39a87" />
      <MonumentPart p={[0, 1, 1.41]} s={[1.4, 0.4, 0.04]} c="#b09965" />
      <MonumentPart p={[0, 2.26, -0.74]} s={[2.5, 1.36, 0.41]} c="#654f37" />
      <MonumentPart shape="column" p={[0, 2.13, 0.29]} s={[2.5, 1.07, 1.95]} c={bronze} />
      <MonumentPart shape="column" p={[0, 3.18, -0.18]} s={[1.98, 1.67, 1.45]} c={bronze} />
      <MonumentPart p={[0, 3.28, 0.54]} s={[0.53, 0.48, 0.08]} c="#b3894c" />
      <MonumentPart shape="ball" p={[0.89, 2.77, 0.48]} s={[0.94, 1.13, 0.96]} c={bronze} />
      <MonumentPart p={[0.92, 3.07, 0.86]} s={[0.65, 0.13, 0.58]} r={[0.12, -0.11, 0]} c="#c6a563" />
      <MonumentPart shape="ball" p={[-0.98, 3.22, 0.34]} s={[0.88, 1.16, 1.03]} c={bronze} />
      <MonumentPart shape="ball" p={[-1.15, 3.94, 0.68]} s={[0.43, 0.61, 0.46]} c="#ab8250" />
      <MonumentPart shape="ball" p={[0, 4.23, 0.05]} s={[0.9, 1, 0.84]} c="#ab8250" />
      <MonumentPart shape="ball" p={[0, 3.89, 0.35]} s={[0.39, 0.72, 0.29]} c="#624d34" />
      <MonumentPart shape="column" p={[0, 4.79, -0.09]} s={[0.98, 0.82, 0.88]} c="#5d4d38" />
      {[1, -1].map((side) => (
        <MonumentPart key={side} p={[side * 0.6, 4.92, -0.1]} s={[0.51, 0.15, 0.33]} r={[0, 0, side * 0.3]} c="#5d4d38" />
      ))}
    </group>
  );
}

export default function KoreaPlaza({ onVisit }: { onVisit: (x: number, z: number) => void }) {
  const material = useMemo(() => signMaterial(), []);
  const active = useWorldActive();
  // The props answer K while Korea is the live world.
  useEffect(() => (active ? registerInteractables(koreaPropItems()) : undefined), [active]);
  return (
    <group name="korea-public-grounds">
      {grounds.map(({ name, geometry, color }) => (
        <mesh key={name} name={name} geometry={geometry} position-y={0.168} receiveShadow>
          <meshStandardMaterial color={color} roughness={1} />
        </mesh>
      ))}
      <WorldSceneryParts parts={groundParts} />
      <NaturalTrees trees={KOREA_PUBLIC_TREES} />
      <KingSejong onVisit={onVisit} />
      <WorldSceneryParts parts={parts} />
      <NaturalTrees trees={trees} />
      <mesh geometry={signGeometry} material={material} dispose={null} />
      <PlazaMotion />
    </group>
  );
}
