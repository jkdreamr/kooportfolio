/**
 * Village fill art (lazy chunk): Home's and Stanford's lawn dressing from
 * core/villageFill, drawn as one WorldSceneryParts set (five instanced draws
 * on the scenery's own material) plus its trees as one NaturalTrees grove.
 * Registers what each thing does (villageFillItems) and draws the little
 * use effects on the menagerie's part material, only while one plays.
 * Low tiers keep every solid piece and drop most garnish (flowers, washing,
 * fruit, chalk, extra bikes).
 */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Tier } from "../../stage/contract";
import { declareRoom, roomProgress } from "../core/discoveries";
import { activate, onInteract, registerInteractables, useInteractables } from "../core/interactables";
import { exposeQa } from "../../stage/qa";
import { useGame } from "../core/store";
import { terrainHeightAt } from "../core/terrain";
import { installFillSolids, VILLAGE_FILL, type FillProp } from "../core/villageFill";
import { useWorldActive } from "../engine/active";
import { PartBatch, partMaterial, shapeGeometries } from "./character/parts";
import { bakeRocks, rockMaterialShared } from "./env/Rocks";
import { useEnvTier } from "./env/tier";
import { FILL_POND, pondStones } from "./pondStones";
import { NaturalTrees, type TreePlacement } from "./TreeArt";
import { fillInteractables, fillRoom, fx, lastLine, type FillWorld } from "./villageFillItems";
import { WorldSceneryParts, type SceneryPart } from "./WorldSceneryParts";

const noRaycast = () => undefined;
// Solid as soon as it can be drawn (core/world).
installFillSolids();

type V3 = [number, number, number];
type Shape = NonNullable<SceneryPart["shape"]>;
const WOOD = "#a48a62",
  WOOD_DARK = "#7d6446",
  IRON = "#3f4a47",
  STONE = "#cfc6b4",
  CARDINAL = "#8c1515";

/** Builds one prop's parts in its own frame, then places them. */
class Builder {
  parts: SceneryPart[] = [];
  trees: TreePlacement[] = [];
  private q = new THREE.Quaternion();
  private turnQ = new THREE.Quaternion();
  private e = new THREE.Euler();
  private x = 0;
  private z = 0;
  private y = 0.2;
  private c = 1;
  private s = 0;
  constructor(
    public world: FillWorld,
    public garnish: number,
  ) {}
  at(x: number, z: number, turn: number) {
    this.x = x;
    this.z = z;
    this.y = 0.2 + terrainHeightAt(x, z, this.world);
    this.c = Math.cos(turn);
    this.s = Math.sin(turn);
    this.turnQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  }
  /** A part at local (lx, ly, lz), size, colour, shape, local rotation. */
  p(lx: number, ly: number, lz: number, w: number, h: number, d: number, color: string, shape: Shape = "block", r?: V3) {
    this.q.setFromEuler(this.e.set(...(r ?? [0, 0, 0])));
    this.q.premultiply(this.turnQ);
    this.e.setFromQuaternion(this.q);
    this.parts.push({
      p: [this.x + lx * this.c + lz * this.s, this.y + ly, this.z - lx * this.s + lz * this.c],
      s: [w, h, d],
      c: color,
      shape,
      r: [this.e.x, this.e.y, this.e.z],
    });
  }
  /** Garnish: drawn on a share of tiers (index i of n kept while i < n × garnish). */
  keep(i: number, n: number) {
    return i < Math.max(1, Math.round(n * this.garnish));
  }
}

const SHIRTS = ["#d4573f", "#3b6aa0", "#e2b13c", "#5c8f5a", "#ece6d8", "#8a5aa0"];
const SKIN = ["#e8bf98", "#c99268", "#8d5a3b", "#f0cfae"];

const HAIR = ["#3a2a20", "#1f1b1a", "#7a4f2c", "#c9a25a", "#8c8c8c"];
const SLACKS = ["#3d4a5c", "#5b4a3a", "#2f3d33", "#6b6f78"];

/**
 * A lawn regular in the villagers' proportions (about 1.1 tall, a large
 * head): two legs and shoes, both arms, hair and eyes, standing with one
 * arm up for the disc or sitting on a seat whose top is `seat` above the
 * lawn. Static parts in the fill's own batches; `face` turns it about +y.
 */
function figure(b: Builder, lx: number, lz: number, i: number, seat: number | null, face = 0, lap = false) {
  const shirt = SHIRTS[i % SHIRTS.length],
    skin = SKIN[i % SKIN.length],
    slacks = SLACKS[i % SLACKS.length];
  const c = Math.cos(face),
    s = Math.sin(face);
  const put = (dx: number, y: number, dz: number, w: number, h: number, d: number, color: string, shape: Shape = "stone", tilt = 0) =>
    b.p(lx + dx * c + dz * s, y, lz - dx * s + dz * c, w, h, d, color, shape, [0, face, tilt]);
  // Hips: the seat's top, or standing height.
  const hip = seat ?? 0.36;
  for (const side of [-1, 1]) {
    const x = side * 0.078;
    if (seat === null) {
      put(x, 0.21, 0, 0.115, 0.3, 0.125, slacks);
      put(x, 0.035, 0.025, 0.12, 0.07, 0.2, "#3a2f2a");
      // The right arm is up for the catch; the left hangs.
      if (side > 0) {
        put(0.235, hip + 0.42, 0, 0.085, 0.3, 0.095, shirt, "stone", -0.45);
        put(0.31, hip + 0.58, 0, 0.05, 0.05, 0.05, skin, "rock");
      } else {
        put(-0.2, hip + 0.17, 0, 0.085, 0.3, 0.095, shirt, "stone", -0.1);
        put(-0.215, hip + 0, 0, 0.048, 0.048, 0.048, skin, "rock");
      }
    } else {
      put(x, hip + 0.055, 0.15, 0.115, 0.11, 0.32, slacks);
      put(x, hip - 0.1, 0.3, 0.105, 0.3, 0.115, slacks);
      put(x, hip - 0.27, 0.335, 0.12, 0.07, 0.19, "#3a2f2a");
      put(side * 0.2, hip + 0.2, 0.02, 0.085, 0.27, 0.095, shirt);
      put(side * 0.15, hip + 0.125, 0.17, 0.048, 0.048, 0.048, skin, "rock");
    }
    if (b.keep(1, 2)) put(side * 0.058, hip + 0.52, 0.136, 0.03, 0.042, 0.03, "#2b2420", "block");
  }
  put(0, hip + 0.17, seat === null ? 0 : -0.02, 0.3, 0.34, 0.19, shirt);
  const back = seat === null ? 0 : -0.02;
  put(0, hip + 0.5, back, 0.152, 0.158, 0.152, skin, "rock");
  put(0, hip + 0.575, back - 0.022, 0.162, 0.11, 0.165, HAIR[i % HAIR.length], "rock");
  if (lap && b.keep(i % 2, 2)) {
    put(0, hip + 0.125, 0.2, 0.26, 0.02, 0.18, "#2b2f33", "block");
    b.p(lx + 0.31 * s, hip + 0.22, lz + 0.31 * c, 0.26, 0.18, 0.015, "#2b2f33", "block", [0.3, face, 0]);
  }
}

function bike(b: Builder, lx: number, lz: number, color: string) {
  for (const dz of [-0.5, 0.5]) b.p(lx, 0.34, lz + dz, 0.66, 0.66, 0.66, "#2b2f33", "ring", [0, Math.PI / 2, 0]);
  b.p(lx, 0.55, lz, 0.05, 0.05, 0.95, color, "block", [0.15, 0, 0]);
  b.p(lx, 0.72, lz - 0.32, 0.12, 0.04, 0.24, "#2b2f33");
  b.p(lx, 0.88, lz + 0.42, 0.45, 0.04, 0.04, "#2b2f33");
}

function draw(b: Builder, [kind, x, z, turn]: FillProp, i: number) {
  b.at(x, z, turn);
  const stanford = b.world === "stanford";
  switch (kind) {
    case "lamp":
      if (b.keep(1, 2)) b.p(0, 0.15, 0, 0.24, 0.3, 0.24, IRON, "column");
      b.p(0, 1.6, 0, 0.09, 3, 0.09, IRON, "column");
      b.p(0, 3.12, 0, 0.3, 0.38, 0.3, "#f6e3a4");
      if (b.keep(1, 2)) b.p(0, 3.36, 0, 0.42, 0.09, 0.42, stanford ? CARDINAL : IRON);
      break;
    case "bench":
      b.p(0, 0.62, 0, 1.7, 0.08, 0.5, stanford ? "#b5a084" : WOOD);
      b.p(0, 0.96, -0.24, 1.7, 0.36, 0.06, stanford ? "#b5a084" : WOOD, "block", [-0.12, 0, 0]);
      for (const s of [-0.75, 0.75]) b.p(s, 0.3, 0, 0.08, 0.6, 0.5, IRON);
      if (stanford && b.keep(i % 3, 3)) figure(b, -0.42, 0.02, i, 0.66, 0, true);
      break;
    case "bed": {
      b.p(0, 0.2, 0, 2.4, 0.4, 1, "#806b4a", "stone");
      b.p(0, 0.41, 0, 2.2, 0.04, 0.8, "#5d4a35");
      const colors = stanford ? ["#e8892b", "#f0b13a", "#9b7cc4"] : ["#d4573f", "#e9c55a", "#b5a0d8", "#f2f0e6"];
      for (let k = 0; k < 10; k++)
        if (b.keep(k, 10)) {
          b.p(-0.95 + (k % 5) * 0.47, 0.55, k < 5 ? -0.2 : 0.2, 0.2, 0.18, 0.2, "#5d8a4a", "rock");
          b.p(-0.95 + (k % 5) * 0.47, 0.68, k < 5 ? -0.2 : 0.2, 0.11, 0.08, 0.11, colors[k % colors.length], "rock");
        }
      break;
    }
    case "mailbox":
      b.p(0, 0.55, 0, 0.08, 1.1, 0.08, WOOD_DARK);
      b.p(0, 1.18, 0, 0.26, 0.24, 0.42, stanford ? "#2f5f8f" : "#3b6aa0", "stone");
      b.p(0.15, 1.3, 0.08, 0.02, 0.18, 0.08, "#c0392b");
      break;
    case "rack": {
      b.p(0, 0.08, 0, 2, 0.05, 0.08, IRON);
      for (let k = 0; k < 4; k++) if (b.keep(k, 4)) b.p(-0.75 + k * 0.5, 0.42, 0, 0.65, 0.65, 0.65, IRON, "ring", [0, Math.PI / 2, 0]);
      const colors = stanford ? [CARDINAL, "#ece6d8", "#2b2f33"] : ["#3b6aa0", "#d4573f", "#5c8f5a"];
      for (let k = 0; k < 3; k++) if (b.keep(k, 3)) bike(b, -0.75 + k * 0.75, 0.05, colors[k]);
      break;
    }
    case "swing": {
      b.p(0, 2.15, 0, 2.7, 0.1, 0.1, "#c0392b");
      for (const sx of [-1.3, 1.3]) for (const sz of [-1, 1]) b.p(sx, 1.07, sz * 0.38, 0.09, 2.25, 0.09, "#c0392b", "block", [sz * 0.33, 0, 0]);
      for (const [k, sx] of [-0.55, 0.55].entries()) {
        for (const cz of [-0.08, 0.08]) if (b.keep(1, 2)) b.p(sx + cz * 2, 1.35, 0, 0.02, 1.55, 0.02, IRON);
        b.p(sx, 0.56, 0, 0.45, 0.05, 0.2, k ? "#2e86c1" : "#e2b13c");
      }
      break;
    }
    case "slide": {
      b.p(0, 1.4, -1.05, 0.8, 0.08, 0.6, "#5c8f5a");
      for (const sx of [-0.36, 0.36]) {
        b.p(sx, 0.75, -1.4, 0.06, 1.5, 0.06, IRON);
        b.p(sx, 0.75, -0.75, 0.06, 1.5, 0.06, IRON);
      }
      for (let k = 0; k < 4; k++) if (b.keep(k, 4)) b.p(0, 0.35 + k * 0.33, -1.45, 0.7, 0.04, 0.06, IRON);
      b.p(0, 0.8, 0.35, 0.6, 0.05, 2.5, "#e67e22", "block", [0.5, 0, 0]);
      for (const sx of [-0.3, 0.3]) if (b.keep(1, 2)) b.p(sx, 0.9, 0.35, 0.04, 0.12, 2.5, "#d35400", "block", [0.5, 0, 0]);
      break;
    }
    case "crates": {
      for (const [k, [cx, cy, cz]] of ([[-0.35, 0.28, 0], [0.35, 0.28, 0], [0, 0.84, 0]] as V3[]).entries()) {
        b.p(cx, cy, cz, 0.62, 0.52, 0.62, k === 2 ? WOOD_DARK : WOOD, "stone");
        const fruit = ["#c0392b", "#e67e22", "#8fb446"][k];
        for (let f = 0; f < 4; f++) if (b.keep(f, 4)) b.p(cx - 0.14 + (f % 2) * 0.28, cy + 0.3, cz - 0.14 + (f >> 1) * 0.28, 0.12, 0.12, 0.12, fruit, "rock");
      }
      break;
    }
    case "laundry": {
      for (const sx of [-2, 2]) {
        b.p(sx, 1.05, 0, 0.08, 2.1, 0.08, WOOD_DARK);
        b.p(sx, 2.05, 0, 0.06, 0.06, 0.5, WOOD_DARK);
      }
      for (const sz of [-0.18, 0.18]) b.p(0, 2.02, sz, 4, 0.015, 0.015, "#ece6d8");
      const cloth = ["#ece6d8", "#d4573f", "#3b6aa0", "#e2b13c", "#f2f0e6", "#5c8f5a", "#ece6d8"];
      for (let k = 0; k < 7; k++)
        if (b.keep(k, 7)) {
          const sock = k % 3 === 2;
          b.p(-1.6 + k * 0.52, sock ? 1.82 : 1.68, k % 2 ? 0.18 : -0.18, sock ? 0.14 : 0.44, sock ? 0.36 : 0.62, 0.02, cloth[k]);
        }
      break;
    }
    case "pond": {
      b.p(0, 0.02, 0, FILL_POND[0], 0.04, FILL_POND[1], "#5b9bb5", "column");
      // Its rim stones: pondStones, one baked mesh (below).
      for (let k = 0; k < 4; k++) if (b.keep(k, 4)) b.p(-0.6 + k * 0.4, 0.06, k % 2 ? 0.3 : -0.25, 0.22, 0.01, 0.22, "#6f9b4e", "column");
      break;
    }
    case "picnic": {
      for (let k = 0; k < 4; k++) b.p(-0.45 + (k % 2) * 0.9, 0.015, -0.35 + (k >> 1) * 0.7, 0.9, 0.02, 0.7, (k + (k >> 1)) % 2 ? "#ece6d8" : "#c0392b");
      b.p(0.5, 0.14, 0.3, 0.4, 0.24, 0.3, "#a0773f", "stone");
      b.p(0.5, 0.3, 0.3, 0.3, 0.3, 0.3, "#7a5a32", "ring");
      if (b.keep(0, 2)) for (const dx of [-0.3, 0]) b.p(dx, 0.04, -0.2, 0.16, 0.02, 0.16, "#f2f0e6", "column");
      break;
    }
    case "sign": {
      b.p(0, 1.4, 0, 0.1, 2.8, 0.1, WOOD_DARK);
      for (const [k, a] of [0.4, -0.9, 2.2].entries()) if (b.keep(k, 3)) b.p(0, 2.3 + k * 0.2, 0, 0.95, 0.15, 0.04, stanford ? (k ? "#b5a084" : CARDINAL) : ["#d9c49b", "#c9b48a", "#e2d3ad"][k], "block", [0, a, 0]);
      break;
    }
    case "cat":
      b.p(0, 0.03, 0, 0.42, 0.05, 0.42, "#9b4d4d", "column");
      b.p(0, 0.15, 0, 0.26, 0.13, 0.19, stanford ? "#4a4440" : "#dba962", "rock");
      b.p(0.2, 0.2, 0.06, 0.12, 0.11, 0.11, stanford ? "#4a4440" : "#dba962", "rock");
      for (const ez of [0, 0.1]) if (b.keep(1, 2)) b.p(0.23, 0.31, ez, 0.03, 0.06, 0.03, stanford ? "#4a4440" : "#c79450");
      break;
    case "doghouse":
      b.p(0, 0.38, 0, 1.0, 0.76, 1.1, "#b0563d", "stone");
      for (const sx of [-1, 1]) b.p(sx * 0.27, 0.95, 0, 0.62, 0.06, 1.2, "#5a4636", "block", [0, 0, sx * -0.6]);
      b.p(0, 0.32, 0.56, 0.38, 0.46, 0.02, "#2b2420");
      b.p(0.62, 0.04, 0.45, 0.16, 0.06, 0.16, "#3b6aa0", "column");
      break;
    case "truck": {
      const body = stanford ? "#2f6f5e" : "#c9483b";
      b.p(-0.3, 1.3, 0, 3.4, 1.9, 1.9, body, "stone");
      b.p(1.7, 1.0, 0, 0.75, 1.3, 1.85, "#ece6d8", "stone");
      b.p(1.95, 1.35, 0, 0.3, 0.45, 1.7, "#7fa6b8");
      b.p(-0.3, 1.6, 0.96, 1.8, 0.7, 0.02, "#2b2420");
      b.p(-0.3, 1.2, 1.02, 1.8, 0.05, 0.16, "#d9d2c3");
      b.p(-0.3, 2.42, 1.15, 2, 0.04, 0.55, stanford ? CARDINAL : "#e2b13c", "block", [0.25, 0, 0]);
      b.p(-0.3, 2.5, 0, 1.6, 0.42, 0.08, "#f2f0e6");
      for (const sx of [-1.4, 1.4])
        for (const sz of [-0.95, 0.95]) {
          b.p(sx, 0.32, sz, 0.36, 0.22, 0.36, "#2b2f33", "column", [Math.PI / 2, 0, 0]);
          // Hubcaps proud of each tyre.
          b.p(sx, 0.32, sz * 1.13, 0.17, 0.03, 0.17, "#c8ccd0", "column", [Math.PI / 2, 0, 0]);
        }
      // Awning stripes, a hair thicker than the canvas so they show both sides.
      for (const k of [-0.75, -0.25, 0.25, 0.75]) b.p(-0.3 + k, 2.42, 1.15, 0.22, 0.05, 0.56, "#f2f0e6", "block", [0.25, 0, 0]);
      // The serving window: espresso machine and its group heads, cups on the counter.
      b.p(-0.85, 1.36, 1.0, 0.4, 0.27, 0.12, "#a3a8ad");
      b.p(-0.85, 1.32, 1.07, 0.24, 0.05, 0.04, "#2b2420");
      for (let k = 0; k < 3; k++) if (b.keep(k, 3)) b.p(-0.1 + k * 0.2, 1.27, 1.05, 0.08, 0.1, 0.08, k === 1 ? "#c9a26a" : "#f2f0e6", "column");
      // Menu board beside the window, chalk lines on it.
      b.p(0.98, 1.55, 0.965, 0.5, 0.62, 0.02, "#24332b");
      for (let k = 0; k < 3; k++) if (b.keep(k, 3)) b.p(0.96 - (k % 2) * 0.04, 1.72 - k * 0.15, 0.98, 0.34 - (k % 2) * 0.08, 0.03, 0.01, "#ece6d8");
      // A lamp on a bracket over the menu, and headlights on the cab.
      if (b.keep(0, 2)) {
        b.p(0.98, 2.14, 1.06, 0.03, 0.03, 0.22, IRON);
        b.p(0.98, 2.06, 1.17, 0.11, 0.1, 0.11, "#ffd98a", "rock");
      }
      for (const sz of [-0.65, 0.65]) b.p(2.08, 0.72, sz, 0.03, 0.14, 0.2, "#f2f0e6");
      break;
    }
    case "chalk":
      for (const sz of [-1, 1]) {
        b.p(0, 0.5, sz * 0.12, 0.62, 0.95, 0.04, WOOD_DARK, "block", [sz * -0.22, 0, 0]);
        b.p(0, 0.55, sz * 0.145, 0.52, 0.78, 0.01, "#24332b", "block", [sz * -0.22, 0, 0]);
      }
      for (let k = 0; k < 3; k++) if (b.keep(k, 3)) b.p(-0.05 + (k % 2) * 0.06, 0.78 - k * 0.18, 0.17, 0.32 - k * 0.06, 0.03, 0.01, "#ece6d8", "block", [-0.22, 0, 0]);
      break;
    case "cafe": {
      b.p(0, 0.76, 0, 0.45, 0.04, 0.45, stanford ? "#ece6d8" : WOOD, "column");
      b.p(0, 0.38, 0, 0.06, 0.76, 0.06, IRON, "column");
      b.p(0, 0.79, -0.05, 0.32, 0.02, 0.22, "#a3a8ad");
      b.p(0, 0.9, -0.16, 0.32, 0.22, 0.015, "#5e646b", "block", [-0.25, 0, 0]);
      b.p(0, 1.3, 0, 0.03, 1.9, 0.03, IRON, "column");
      b.p(0, 2.3, 0, 1.1, 0.14, 1.1, stanford ? CARDINAL : "#2e86c1", "column");
      for (const sx of [-0.7, 0.7]) {
        b.p(sx, 0.45, 0, 0.4, 0.05, 0.4, IRON);
        b.p(sx + Math.sign(sx) * 0.18, 0.7, 0, 0.04, 0.5, 0.4, IRON);
      }
      if (b.keep(0, 2)) figure(b, 0.68, 0, i, 0.475, -Math.PI / 2);
      break;
    }
    case "frisbee": {
      const spots: V3[] = [[-2.2, 0, 0.6], [2.2, 0.4, -2.6], [0, -2.4, 0]];
      spots.forEach(([fx, fz, face], k) => figure(b, fx, fz, i + k, null, face));
      b.p(-0.6, 1.9, -0.6, 0.15, 0.02, 0.15, "#f2f0e6", "column", [0.2, 0, 0.1]);
      break;
    }
    case "sculpture":
      b.p(0, 0.3, 0, 1.2, 0.6, 1.2, STONE, "stone");
      b.p(0, 1.55, 0, 1.7, 1.7, 1.7, "#8a6a44", "ring", [0, 0.4, 0.25]);
      b.p(0, 1.35, 0, 0.3, 1.3, 0.3, "#8a6a44", "rock", [0.3, 0, 0.2]);
      break;
    case "fountain":
      b.p(0, 0.22, 0, 1.3, 0.45, 1.3, STONE, "column");
      b.p(0, 0.46, 0, 1.15, 0.03, 1.15, "#78b4c8", "column");
      b.p(0, 0.8, 0, 0.18, 0.8, 0.18, STONE, "column");
      b.p(0, 1.22, 0, 0.5, 0.12, 0.5, STONE, "column");
      b.p(0, 1.29, 0, 0.42, 0.02, 0.42, "#8fc4d6", "column");
      break;
    case "banner":
      for (const sx of [-1.5, 1.5]) b.p(sx, 1.7, 0, 0.08, 3.4, 0.08, IRON, "column");
      b.p(0, 2.9, 0, 2.9, 0.9, 0.03, stanford ? CARDINAL : "#3b6aa0");
      b.p(0, 2.55, 0, 2.9, 0.07, 0.035, "#f2f0e6");
      if (stanford) b.p(0, 2.95, 0, 0.22, 0.5, 0.04, "#2f6b3a", "block", [0, 0, 0]);
      break;
    case "oak":
    case "palm":
      b.trees.push({ p: [x, 0.22, z], size: kind === "palm" ? 1.2 : 1.05, variant: i * 7, species: kind });
      break;
  }
}

export function buildFill(world: FillWorld, tier: Tier) {
  const b = new Builder(world, tier === "low" ? 0.35 : tier === "medium" ? 0.7 : 1);
  VILLAGE_FILL[world].forEach((prop, i) => draw(b, prop, i));
  return { parts: b.parts, trees: b.trees };
}

const FX_COLORS = { hearts: "#e0566b", sparkle: "#f6e3a4", splash: "#bfe3ea", petals: "#e9a0b8", notes: "#f2f0e6", disc: "#f2f0e6" } as const;
const tmpP: V3 = [0, 0, 0],
  tmpS: V3 = [0, 0, 0];

function Effects() {
  const batch = useMemo(() => new PartBatch({ sphere: 32, box: 1, cone: 1, capsule: 1 }), []);
  const geometry = shapeGeometries("low").sphere;
  const state = useMemo(() => ({ live: false }), []);
  useFrame((_, delta) => {
    fx.t += Math.min(delta, 0.05);
    let live = false;
    for (const slot of fx.slots) if (fx.t - slot.at < 1.4) live = true;
    const mesh = batch.meshes.sphere;
    if (!mesh) return;
    if (!live) {
      if (state.live) mesh.visible = false;
      state.live = false;
      return;
    }
    state.live = true;
    mesh.visible = true;
    batch.begin();
    for (const slot of fx.slots) {
      const u = (fx.t - slot.at) / 1.4;
      if (u < 0 || u >= 1) continue;
      const color = FX_COLORS[slot.kind];
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + u * 2;
        const spread = slot.kind === "splash" ? 0.9 * u : 0.35 + 0.25 * u;
        tmpP[0] = slot.x + Math.cos(a) * spread;
        tmpP[1] = slot.y + (slot.kind === "splash" ? 0.5 * u - u * u : u * 0.9) + (k % 3) * 0.08;
        tmpP[2] = slot.z + Math.sin(a) * spread;
        const r = 0.05 * (1 - u) + 0.015;
        tmpS[0] = tmpS[1] = tmpS[2] = r;
        batch.part("sphere", color, tmpP, tmpS);
      }
    }
    batch.end();
  });
  return (
    <instancedMesh
      name="village-fill-fx"
      ref={(mesh) => {
        if (mesh) {
          batch.meshes.sphere = mesh;
          mesh.count = 0;
          mesh.visible = false;
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        } else delete batch.meshes.sphere;
      }}
      args={[geometry, partMaterial(), batch.capacity.sphere]}
      frustumCulled={false}
      userData={{ noBake: true }}
      dispose={null}
    />
  );
}

/** Mounted by the Hub at Home and Stanford. */
export default function VillageFill({ world }: { world: FillWorld }) {
  const tier = useEnvTier();
  const active = useWorldActive();
  const { parts, trees } = useMemo(() => buildFill(world, tier), [world, tier]);
  const stones = useMemo(() => bakeRocks(world, pondStones(world)), [world]);
  useEffect(() => () => stones?.dispose(), [stones]);
  useEffect(() => {
    if (!active) return;
    const items = fillInteractables(world);
    const room = fillRoom(world);
    declareRoom(room, items.filter((item) => item.discover !== false).map((item) => item.id));
    const off = registerInteractables(items);
    exposeQa({
      villageFill: {
        items: () => items.map(({ id, label, x, z }) => ({ id, label, x, z })),
        use: (id: string) => {
          const item = items.find((entry) => entry.id === id);
          return item ? activate(item, "script") : false;
        },
        focus: () => useInteractables.getState().focus?.id ?? null,
      },
    });
    // A first find adds the village's count to the line.
    const offUse = onInteract((event) => {
      if (event.item.room !== room || !event.first) return;
      const { found, total } = roomProgress(room);
      useGame.setState({ notice: `${lastLine.text} · New find ${found}/${total}` });
    });
    return () => {
      off();
      offUse();
    };
  }, [world, active]);
  return (
    <group name="village-fill">
      <WorldSceneryParts parts={parts} />
      {/* Every pond's rim stones: one static mesh on the granite's material. */}
      {stones && <mesh name="pond-stones" geometry={stones} material={rockMaterialShared} castShadow receiveShadow raycast={noRaycast} dispose={null} />}
      {/* The light crowns and trunks: the leaf shell still dresses them. */}
      {trees.length > 0 && <NaturalTrees trees={trees} lod="low" />}
      <Effects />
    </group>
  );
}
