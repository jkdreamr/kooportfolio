import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { create } from "zustand";
import { runtime, useGame } from "../../core/store";
import { keys, touch } from "../../core/input";
import { stampMemory } from "../../core/passport";
import { cue } from "../../core/audio/cues";
import { endGameMode, startGameMode, useGameMode } from "../../core/gameMode";
import { sound } from "../../core/sound";
import { daylightClock } from "../../core/timeOfDay";
import { sampleDaylight } from "../../core/daylight";
import {
  CRUISE_DRIFT,
  CRUISE_LEAVE,
  CRUISE_SECONDS,
  CYCLE_LOOPS,
  CYCLISTS,
  FERRY_CYCLE,
  MOUTH,
  RIBBON_HALF,
  RIBBON_SPAN,
  RIVER_Y,
  cruisePoint,
  beatAt,
  coastX,
  cruiseAt,
  cruiseHour,
  driftShare,
  type CruiseState,
  FERRY_BOARD,
  FERRY_LENGTH,
  FERRY_PIER_X,
  FERRY_RIDER_Z,
  FERRY_WIDTH,
  PICNIC_MATS,
  PICNIC_SEATS,
  PICNIC_SEAT_Y,
  RAMEN_COOKER,
  SWANS,
  canBoard,
  showLeft,
  startFountainShow,
  ferryAt,
  onLoop,
  type FerryState,
  type Placed,
} from "../../core/hanRiver";
import { useWorldActive } from "../../engine/active";
import { sculptedMaterial } from "../Surface";
import { cloudLikeMaterial } from "../env/Clouds";
import { riverMaterial } from "../KoreaWorldEnvironment";
import { KOREA_BRIDGE } from "../HanRiverBridge";
import { SHOW_DUSK } from "../../core/fountainShow";
import { screenOverlayNoOcclude } from "../screenOverlay";
import { ModeCamera } from "./modeCamera";
import { exposeQa } from "../../../stage/qa";
import "./workout.css";
import { KEYMAP, is } from "../../core/keymap";
import { KeyHint } from "../../ui/KeyHint";
import { entranceNear, type StationId } from "../../core/subway";
import { goDown, loadSubway } from "./subwayEntry";

/**
 * Han River life in two instanced meshes (boxes and cylinders, two draws,
 * no shadow casting): a ferry you can ride, pedal swans, cyclists on both
 * cycle lanes, picnic mats with stools for the picnickers (core/npcRoutines)
 * and the convenience-store ramen cooker (the "ramen-1" side activity).
 * Moving pieces rewrite their instance matrices each frame from scratch
 * objects: no allocation per frame.
 */

type Geo = "box" | "cyl";
type Part = { geo: Geo; p: THREE.Vector3Tuple; s: THREE.Vector3Tuple; r?: THREE.Vector3Tuple; c: string };
const box = (p: THREE.Vector3Tuple, s: THREE.Vector3Tuple, c: string, r?: THREE.Vector3Tuple): Part => ({ geo: "box", p, s, c, r });
const cyl = (p: THREE.Vector3Tuple, s: THREE.Vector3Tuple, c: string, r?: THREE.Vector3Tuple): Part => ({ geo: "cyl", p, s, c, r });

// --- Static props --------------------------------------------------------
const statics: Part[] = [];
for (const [i, { x, z, c, c2 }] of PICNIC_MATS.entries()) {
  // A two-tone tarp mat, snacks, cans and a delivery box.
  statics.push(box([x, 0.235, z], [2.2, 0.02, 1.7], c));
  for (let k = 0; k < 3; k++) statics.push(box([x - 0.73 + k * 0.73, 0.237, z], [0.36, 0.02, 1.7], c2));
  statics.push(box([x + 0.3, 0.3, z - 0.1], [0.42, 0.12, 0.32], "#f0c34a"));
  statics.push(box([x + 0.3, 0.365, z - 0.1], [0.44, 0.015, 0.34], "#c9483b"));
  statics.push(cyl([x - 0.15, 0.3, z - 0.35], [0.05, 0.13, 0.05], i % 2 ? "#3a8f5b" : "#c8b45a"));
  statics.push(cyl([x - 0.02, 0.3, z - 0.4], [0.05, 0.13, 0.05], "#d8dde0"));
  statics.push(cyl([x + 0.65, 0.285, z + 0.3], [0.09, 0.1, 0.09], "#efe6d0"));
  const [sx, sz] = PICNIC_SEATS[i];
  for (const dx of [0, 1.25]) {
    // Low folding stools: seat top at PICNIC_SEAT_Y.
    statics.push(box([sx + dx, PICNIC_SEAT_Y - 0.02, sz], [0.36, 0.04, 0.32], i === 1 ? "#3e8a63" : "#c8463a"));
    statics.push(box([sx + dx, 0.22, sz], [0.3, 0.05, 0.03], "#5c6466", [0.6, 0, 0]));
  }
}
// The instant-ramen cooker: a red-and-steel kiosk with cups on top.
{
  const [x, z] = RAMEN_COOKER;
  statics.push(box([x, 0.66, z], [0.62, 0.92, 0.5], "#c63c35"));
  statics.push(box([x, 0.98, z + 0.06], [0.64, 0.12, 0.44], "#cfd4d6"));
  statics.push(box([x, 0.72, z + 0.26], [0.42, 0.26, 0.02], "#2b3438"));
  statics.push(box([x, 0.46, z + 0.26], [0.34, 0.08, 0.03], "#f1d36a"));
  for (const dx of [-0.18, 0.0, 0.18])
    statics.push(cyl([x + dx, 1.1, z - 0.06], [0.07, 0.13, 0.07], dx ? "#e8dcc4" : "#d8443a"));
  statics.push(box([x, 1.36, z - 0.2], [0.7, 0.36, 0.05], "#f6efe0"));
  statics.push(box([x, 1.36, z - 0.18], [0.5, 0.12, 0.03], "#c63c35"));
}
// Ferry pier: a short deck from the south bank, a post and a blue sign.
statics.push(box([FERRY_PIER_X, 0.2, 42.75], [1.3, 0.08, 1.95], "#9a7b58"));
for (const dx of [-0.6, 0.6]) {
  statics.push(box([FERRY_PIER_X + dx, -1.1, 42.1], [0.16, 2.4, 0.16], "#6d7a78"));
  statics.push(box([FERRY_PIER_X + dx, 0.45, 42.75], [0.05, 0.6, 1.9], "#d9d6c8"));
}
statics.push(box([FERRY_PIER_X + 1.05, 0.9, 44.9], [0.08, 1.4, 0.08], "#5c6466"));
statics.push(box([FERRY_PIER_X + 1.05, 1.55, 44.9], [0.8, 0.45, 0.06], "#2f6fb0"));
statics.push(box([FERRY_PIER_X + 1.05, 1.55, 44.94], [0.55, 0.1, 0.02], "#f2efe8"));

// --- The Han's mouth: channel, water gate and lifting bridge -------------
// The river leaves its basin through the east bank, passes under a lifting
// bridge (the promenade) and a stone water gate, and falls off the island.
const LIP = [coastX(MOUTH.z0), coastX(MOUTH.z1)] as const;
const LIP_MID = (LIP[0] + LIP[1]) / 2;
for (const [k, z] of [MOUTH.z0, MOUTH.z1].entries()) {
  // Embankments like the basin's: four courses of blocks under a coping.
  for (let x = MOUTH.x0 + 1.2; x + 1 < LIP[k]; x += 2.4) {
    for (let row = 0; row < 4; row++)
      statics.push(box([x + (row % 2) * 0.6, -0.3 - row * 0.68, z], [2.32, 0.63, 0.55], row % 2 ? "#8c958b" : "#a0a497"));
    statics.push(box([x, 0.08, z], [2.4, 0.25, 0.85], "#c1bdac"));
  }
}
statics.push(box([(MOUTH.x0 + LIP_MID) / 2, -3.4, 41], [LIP_MID - MOUTH.x0 + 0.6, 1, 6.5], "#52655c"));
{
  // The water gate (수문): two stone towers on the banks, a painted gallery
  // across and a tiled roof; the ferry's mast (1.8) passes under at 3.4.
  const x = MOUTH.gate;
  for (const [z, side] of [
    [MOUTH.z0, -1],
    [MOUTH.z1, 1],
  ] as const) {
    const zc = z + side * 0.7;
    for (let i = 0; i < 5; i++)
      statics.push(box([x, -0.05 + i * 0.78, zc], [1.8 - (i % 2) * 0.08, 0.78, 1.95 - (i % 2) * 0.08], i % 2 ? "#959d91" : "#a9ab9d"));
    statics.push(box([x, 3.5, zc], [2, 0.16, 2.15], "#c1bdac"));
  }
  const span = MOUTH.z1 - MOUTH.z0 + 4.3;
  statics.push(box([x, 3.82, 41], [1.2, 0.5, span], "#8f3f31"));
  statics.push(box([x, 3.64, 41], [1.28, 0.1, span + 0.06], "#2f7d74"));
  statics.push(box([x, 4.12, 41], [1.5, 0.1, span + 0.3], "#d9b25a"));
  statics.push(box([x, 4.24, 41], [3.4, 0.16, span + 1.7], "#39444b"));
  statics.push(box([x, 4.46, 41], [2.5, 0.3, span + 1.1], "#434f57"));
  statics.push(box([x, 4.74, 41], [1.5, 0.3, span + 0.6], "#39444b"));
  statics.push(box([x, 4.98, 41], [0.36, 0.24, span + 0.9], "#2c363c"));
  for (const side of [-1, 1]) {
    statics.push(box([x, 5.08, 41 + side * (span / 2 + 0.45)], [0.44, 0.5, 0.26], "#2c363c"));
    for (const dx of [-1.6, 1.6])
      statics.push(box([x + dx, 4.36, 41 + side * (span / 2 + 0.8)], [0.5, 0.14, 0.5], "#39444b", [0, Math.PI / 4, 0]));
    // A name board on each face, and paper lanterns under the gallery.
    statics.push(box([x + side * 0.63, 3.84, 41], [0.05, 0.34, 1.7], "#1f2c35"));
    statics.push(box([x + side * 0.66, 3.84, 41], [0.02, 0.1, 1.2], "#d9b25a"));
    for (let k = 0; k < 5; k++)
      statics.push(cyl([x + side * 0.5, 3.2, 38.9 + k * 1.05], [0.15, 0.34, 0.15], k % 2 ? "#e2574c" : "#f2c66b"));
  }
}

// --- Moving pieces (local: +z forward) -----------------------------------
/** One leaf of the lifting bridge, hinged at the origin and reaching +z. */
const LEAF = 3.03;
const [BRIDGE_X0, BRIDGE_X1] = MOUTH.bridge;
const BRIDGE_W = BRIDGE_X1 - BRIDGE_X0;
const leaf: Part[] = (() => {
  const a: Part[] = [];
  a.push(box([0, -0.04, LEAF / 2], [BRIDGE_W, 0.16, LEAF], "#b8b2a1"));
  a.push(box([0, 0.045, LEAF - 0.1], [BRIDGE_W - 0.3, 0.012, 0.14], "#d8b84f"));
  for (const side of [-1, 1]) {
    const x = side * (BRIDGE_W / 2 - 0.09);
    a.push(box([side * (BRIDGE_W / 2 - 0.4), -0.22, LEAF / 2], [0.16, 0.22, LEAF - 0.1], "#6d7a78"));
    a.push(box([x, 0.2, LEAF / 2], [0.18, 0.34, LEAF], "#c1bdac"));
    a.push(box([x, 0.78, LEAF / 2], [0.07, 0.07, LEAF], "#718781"));
    for (let k = 0; k < 3; k++) a.push(box([x, 0.56, 0.25 + k * ((LEAF - 0.5) / 2)], [0.08, 0.4, 0.08], "#81938a"));
  }
  return a;
})();

const ferry: Part[] = (() => {
  const L = FERRY_LENGTH,
    W = FERRY_WIDTH,
    a: Part[] = [];
  a.push(box([0, -1.95, 0], [W, 1.1, L], "#2c3e55"));
  a.push(box([0, -0.66, 0], [W, 1.5, L], "#eef0ea"));
  a.push(box([0, -0.62, 0], [W + 0.02, 0.32, L - 0.6], "#33506b"));
  a.push(box([0, -1.38, 0], [W + 0.03, 0.08, L + 0.02], "#c9483b"));
  // Bow: a turned block makes the point.
  for (const [y, h, c] of [[-1.95, 1.1, "#2c3e55"], [-0.66, 1.5, "#eef0ea"]] as const)
    a.push(box([0, y, L / 2], [W * 0.707, h, W * 0.707], c, [0, Math.PI / 4, 0]));
  a.push(box([0, 0.12, 0], [W - 0.1, 0.04, L - 0.2], "#b48c5f"));
  // Wheelhouse and roof.
  a.push(box([0, 0.6, 1.0], [1.7, 0.9, 1.7], "#f4f3ee"));
  a.push(box([0, 0.75, 1.0], [1.72, 0.3, 1.72], "#2f5470"));
  a.push(box([0, 1.1, 1.0], [1.95, 0.08, 2.0], "#2c6e8a"));
  a.push(cyl([0.55, 1.45, 1.4], [0.03, 0.62, 0.03], "#d9d6c8"));
  a.push(box([0.55, 1.68, 1.55], [0.02, 0.18, 0.28], "#c9483b"));
  // Rails around the open aft deck.
  for (const side of [-1, 1]) {
    a.push(box([side * (W / 2 - 0.05), 0.45, -0.95], [0.04, 0.04, 3.4], "#d9d6c8"));
    for (let k = 0; k < 5; k++) a.push(box([side * (W / 2 - 0.05), 0.3, -2.55 + k * 0.8], [0.04, 0.32, 0.04], "#d9d6c8"));
  }
  a.push(box([0, 0.45, -2.68], [W - 0.1, 0.04, 0.04], "#d9d6c8"));
  // Life rings and a bench on the aft deck.
  for (const side of [-1, 1]) a.push(cyl([side * (W / 2 + 0.01), -0.3, -1.5], [0.18, 0.05, 0.18], "#e8743b", [0, 0, Math.PI / 2]));
  a.push(box([0, 0.3, -2.3], [1.2, 0.08, 0.32], "#8a6a48"));
  return a;
})();

const swan = (color: string): Part[] => [
  box([0, -2.05, 0], [0.9, 0.42, 1.3], color),
  box([0, -1.82, -0.15], [0.8, 0.14, 0.9], "#e8e2d4"),
  box([0, -1.55, 0.58], [0.16, 0.6, 0.16], color, [-0.25, 0, 0]),
  box([0, -1.22, 0.72], [0.2, 0.18, 0.3], color),
  box([0, -1.24, 0.91], [0.08, 0.06, 0.14], "#e08a2c"),
  box([0, -1.9, -0.62], [0.6, 0.3, 0.12], color, [0.5, 0, 0]),
  // Two riders under a little canopy.
  box([-0.2, -1.6, -0.1], [0.16, 0.16, 0.16], "#d9a77f"),
  box([0.2, -1.6, -0.1], [0.16, 0.16, 0.16], "#b98463"),
  box([0, -1.38, -0.1], [0.84, 0.04, 0.7], "#3f78b5"),
  cyl([0.38, -1.62, -0.1], [0.02, 0.48, 0.02], "#d9d6c8"),
  cyl([-0.38, -1.62, -0.1], [0.02, 0.48, 0.02], "#d9d6c8"),
];

/** Bike and rider; legs are drawn separately (they pedal). */
const bike = (jersey: string, helmet: string): Part[] => [
  cyl([0, 0.42, 0.36], [0.2, 0.035, 0.2], "#22252b", [0, 0, Math.PI / 2]),
  cyl([0, 0.42, -0.36], [0.2, 0.035, 0.2], "#22252b", [0, 0, Math.PI / 2]),
  box([0, 0.62, 0.05], [0.04, 0.04, 0.5], jersey, [0.25, 0, 0]),
  box([0, 0.55, -0.2], [0.04, 0.3, 0.04], jersey, [-0.3, 0, 0]),
  box([0, 0.56, 0.33], [0.04, 0.3, 0.04], "#c9cfbf", [0.3, 0, 0]),
  box([0, 0.42, -0.18], [0.035, 0.035, 0.36], "#c9cfbf"),
  box([0, 0.76, 0.3], [0.34, 0.03, 0.03], "#22252b"),
  box([0, 0.72, -0.24], [0.12, 0.04, 0.2], "#22252b"),
  // Rider: torso leaning over the bars, head, helmet, arms.
  box([0, 0.98, -0.08], [0.26, 0.38, 0.17], jersey, [0.75, 0, 0]),
  box([0, 1.15, 0.13], [0.17, 0.17, 0.17], "#d9a77f"),
  box([0, 1.25, 0.12], [0.2, 0.08, 0.23], helmet),
  box([0.12, 0.93, 0.2], [0.06, 0.06, 0.3], jersey, [0.45, 0, 0]),
  box([-0.12, 0.93, 0.2], [0.06, 0.06, 0.3], jersey, [0.45, 0, 0]),
];
const LEG_PARTS = 4;

// --- Instance layout ------------------------------------------------------
type Slot = { geo: Geo; index: number; local: THREE.Matrix4 };
const counts = { box: 0, cyl: 0 };
const colors = { box: [] as string[], cyl: [] as string[] };
const tmpObj = new THREE.Object3D();
function slot(part: Part): Slot {
  tmpObj.position.set(...part.p);
  tmpObj.scale.set(...part.s);
  tmpObj.rotation.set(...(part.r ?? [0, 0, 0]));
  tmpObj.updateMatrix();
  colors[part.geo].push(part.c);
  return { geo: part.geo, index: counts[part.geo]++, local: tmpObj.matrix.clone() };
}
const staticSlots = statics.map(slot);
const ferrySlots = ferry.map(slot);
const leafSlots = [leaf.map(slot), leaf.map(slot)];
const swanSlots = SWANS.map((s) => swan(s.color).map(slot));
const bikeSlots = CYCLISTS.map((c) => bike(c.jersey, c.helmet).map(slot));
const legSlots = CYCLISTS.map((c) =>
  Array.from({ length: LEG_PARTS }, (_, k) => slot(box([0, 0, 0], [1, 1, 1], k % 2 ? "#22252b" : c.jersey))),
);

const boxGeometry = new THREE.BoxGeometry();
const cylGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
// Same recipe as the scenery parts: shares their compiled program. The
// cruise's set (SilverRiver.tsx) draws its boxes and cylinders with it too.
export const riverLifeMaterial = sculptedMaterial({ roughness: 0.88 });
export const riverLifeGeometry = { box: boxGeometry, cyl: cylGeometry };
const material = riverLifeMaterial;
// --- The river past the coast ----------------------------------------------
// One mesh on the basin's material: the channel through the bank to the
// island's lip, where the river pours off as a waterfall (core/
// islandUnderside's fall, with the mist below), and the ribbon the cruise
// unrolls from that lip: the Silver River. The material draws its banks
// (foam) at v = 0 and its night glow down a line of u (see riverMaterial):
// both edges get foam, the middle the glow.
export const RIBBON_STEPS = 420;
const MOUTH_INDICES = 12;
const smooth01 = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
/** The material's glow peaks at this u (where the bridge's east jets land). */
const GLOW_U = (KOREA_BRIDGE.x + 12) / 74 + 0.122;
const riverOut = (() => {
  const n = RIBBON_STEPS,
    positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  // The channel: bank to bank, from the basin to the lip (the ribbon's
  // first row, so the two share an edge).
  const mid = (MOUTH.z0 + MOUTH.z1) / 2,
    lip: Placed = { x: 0, z: 0, heading: 0 };
  cruisePoint(RIBBON_SPAN[0], lip);
  for (const [x, z, v] of [
    [MOUTH.x0, MOUTH.z0, 0],
    [MOUTH.x0, mid, 0.14],
    [MOUTH.x0, MOUTH.z1, 0],
    [lip.x, MOUTH.z0, 0],
    [lip.x, mid, 0.14],
    [lip.x, MOUTH.z1, 0],
  ]) {
    positions.push(x, RIVER_Y, z);
    uvs.push((x + 12) / 74, v);
  }
  indices.push(0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4);
  // The ribbon, along the cruise's route from the lip and back to it.
  const [s0, s1] = RIBBON_SPAN,
    at: Placed = { x: 0, z: 0, heading: 0 };
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    cruisePoint(s, at);
    // The channel's width at the lip, full width a little way out; the
    // homeward leg lies a hair lower where the two legs share the lip.
    const half = 3 + (RIBBON_HALF - 3) * smooth01(Math.min(i, n - i) / 28);
    const y = RIVER_Y - 0.01 - 0.035 * smooth01((s - 0.5) / 0.1);
    const sin = Math.sin(at.heading),
      cos = Math.cos(at.heading);
    for (let k = -1; k <= 1; k++) {
      positions.push(at.x - cos * k * half, y, at.z + sin * k * half);
      // A slowly shifting silver-blue down the middle.
      uvs.push(k ? GLOW_U + 0.06 : GLOW_U, k ? 0 : 0.577 + 0.085 * Math.sin(s * Math.PI * 6));
    }
    if (i < n) {
      const a = 6 + i * 3;
      // Wound to face up (rows run port to starboard).
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
})();
const ribbonStep = (s: number) =>
  Math.round(((Math.max(RIBBON_SPAN[0], Math.min(RIBBON_SPAN[1], s)) - RIBBON_SPAN[0]) / (RIBBON_SPAN[1] - RIBBON_SPAN[0])) * RIBBON_STEPS);
const riverOutMaterials = [riverMaterial, riverMaterial];
const shown = { from: -1, to: -1 };
/** Show the ribbon between path fractions `from` and `to` (none by default:
 * off the cruise the river ends at the lip, in its fall). */
export function showRibbon(from = 0, to = 0) {
  const first = ribbonStep(from),
    end = ribbonStep(to);
  if (shown.from === first && shown.to === end) return;
  shown.from = first;
  shown.to = end;
  riverOut.clearGroups();
  riverOut.addGroup(0, MOUTH_INDICES, 0);
  if (end > first) riverOut.addGroup(MOUTH_INDICES + first * 12, (end - first) * 12, 1);
}
showRibbon();
/** True while the ribbon carries water at path fraction `s`. */
export const ribbonAt = (s: number) => {
  const step = ribbonStep(s);
  return shown.to > shown.from && step >= shown.from && step <= shown.to;
};
// Spray where the river goes over the lip, and the cloud its fall ends in:
// [x, y, z, size] (the fall hangs just outside the lip and drops 38).
const MIST: readonly (readonly [number, number, number, number])[] = [
  [LIP_MID + 1.9, RIVER_Y - 0.9, 39.4, 4.6],
  [LIP_MID + 2.1, RIVER_Y - 1.3, 41.2, 5.4],
  [LIP_MID + 1.9, RIVER_Y - 0.8, 42.8, 4.4],
  [LIP_MID + 2.6, RIVER_Y - 9, 41, 8],
  [LIP_MID + 3.4, RIVER_Y - 30, 38.8, 14],
  [LIP_MID + 3.2, RIVER_Y - 33, 43.2, 16],
  [LIP_MID + 4.6, RIVER_Y - 37, 41, 22],
  [LIP_MID + 2.4, RIVER_Y - 41, 37, 16],
  [LIP_MID + 5.2, RIVER_Y - 42, 44.8, 18],
  [LIP_MID + 3.6, RIVER_Y - 46, 41, 24],
];
const mistGeometry = new THREE.PlaneGeometry(1, 0.5);
let mistMaterial: THREE.MeshBasicMaterial | null = null;
const WHITE = new THREE.Color(1, 1, 1);

const root = new THREE.Matrix4(),
  out = new THREE.Matrix4(),
  quat = new THREE.Quaternion(),
  pos = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  up = new THREE.Vector3(0, 1, 0),
  dir = new THREE.Vector3(),
  hip = new THREE.Vector3(),
  knee = new THREE.Vector3(),
  foot = new THREE.Vector3(),
  mid = new THREE.Vector3(),
  scale = new THREE.Vector3(),
  rot = new THREE.Quaternion();
const ferryNow: FerryState = { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 };
const placed: Placed = { x: 0, z: 0, heading: 0 };

function setRoot(x: number, y: number, z: number, heading: number, roll = 0) {
  quat.setFromAxisAngle(up, heading);
  if (roll) quat.multiply(rot.setFromAxisAngle(dir.set(0, 0, 1), roll));
  root.compose(pos.set(x, y, z), quat, one);
}
function writeSlots(meshes: Meshes, slots: readonly Slot[]) {
  for (const s of slots) meshes[s.geo].setMatrixAt(s.index, out.multiplyMatrices(root, s.local));
}
/** A box from a to b (local space), `w` thick, under the current root. */
function writeBeam(meshes: Meshes, s: Slot, a: THREE.Vector3, b: THREE.Vector3, w: number) {
  dir.subVectors(b, a);
  const length = dir.length();
  rot.setFromUnitVectors(up, dir.multiplyScalar(1 / Math.max(1e-6, length)));
  s.local.compose(mid.addVectors(a, b).multiplyScalar(0.5), rot, scale.set(w, length, w));
  meshes.box.setMatrixAt(s.index, out.multiplyMatrices(root, s.local));
}
/** One pedalling leg: hip → knee → pedal, knee bent forward. */
function writeLeg(meshes: Meshes, thigh: Slot, shin: Slot, side: number, crank: number) {
  hip.set(side * 0.08, 0.8, -0.18);
  foot.set(side * 0.1, 0.42 + Math.sin(crank) * 0.12, Math.cos(crank) * 0.12);
  const T = 0.3,
    S = 0.32;
  const d = Math.min(T + S - 1e-3, hip.distanceTo(foot));
  const along = (T * T - S * S + d * d) / (2 * d);
  const lift = Math.sqrt(Math.max(0, T * T - along * along));
  dir.subVectors(foot, hip).normalize();
  // Perpendicular in the leg's plane, pointing forward/up.
  knee.set(0, -dir.z, dir.y).multiplyScalar(-1);
  if (knee.z < 0) knee.multiplyScalar(-1);
  knee.multiplyScalar(lift).addScaledVector(dir, along).add(hip);
  writeBeam(meshes, thigh, hip, knee, 0.09);
  writeBeam(meshes, shin, knee, foot, 0.075);
}

type Meshes = { box: THREE.InstancedMesh; cyl: THREE.InstancedMesh };
/** Set at mount; module-owned so the frame loop allocates nothing. */
const meshes = {} as Meshes;

// --- Ferry ride (hub mode "ferry") ---------------------------------------
/** `cruise`: -1 on the timetable, else the Silver River beat (CRUISE_BEATS). */
export const useFerryRide = create<{ riding: boolean; left: boolean; cruise: number; lanterns: number; short: boolean }>(() => ({
  riding: false,
  left: false,
  cruise: -1,
  lanterns: 0,
  short: false,
}));
const riding = () => useGameMode.getState().active?.id === "ferry";
const clock = { now: 0 };
/**
 * The cruise, shared with its set (SilverRiver.tsx, a lazy chunk that
 * registers `ready` when its meshes exist). Module-owned: the frame loop
 * allocates nothing.
 */
export const cruise = {
  /** The rider will sail out this trip (the bridge lifts). */
  armed: false,
  on: false,
  /** Frame-clock second it left at, seconds since, path fraction. */
  start: 0,
  u: 0,
  s: 0,
  x: 0,
  z: 0,
  heading: 0,
  /** Steering, metres to starboard (eased), and the input (-1..1). */
  drift: 0,
  steer: 0,
  /** The rider asked for a lantern (the set takes it). */
  release: false,
  /** The hour it left at, held from then on. */
  hourFrom: 12,
  ready: false,
  /** Bridge leaves: 0 down, 1 lifted. */
  lift: 0,
  /** QA: hold the cruise at this second. */
  hold: -1,
};
const cruiseNow: CruiseState = { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0, s: 0 };
const HELD = "silver-river";
function releaseClock() {
  if (daylightClock.heldBy === HELD) daylightClock.heldBy = null;
}
function endCruise() {
  showRibbon();
  cruise.on = cruise.armed = cruise.release = false;
  cruise.drift = cruise.steer = 0;
  cruise.hold = -1;
  if (useFerryRide.getState().cruise !== -1) useFerryRide.setState({ cruise: -1 });
}
/** Counted by the set: a lantern set adrift or released. */
export function countLantern() {
  useFerryRide.setState((s) => ({ lanterns: s.lanterns + 1 }));
}
/** The crown of the magpie bridge: the stamp. */
export function earnSilverRiver() {
  if (useGame.getState().earnStamp("korea.silver-river")) sound("chime", { gain: 0.5 });
}
exposeQa({
  ferry: () => ferryAt(clock.now, { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 }),
  cruise: {
    /** Jump to second `u` of the cruise and hold there (pass false to run on). */
    seek(u: number, hold = true) {
      if (!riding()) return false;
      cruise.armed = true;
      if (!cruise.on) cruise.hourFrom = daylightClock.hour;
      cruise.on = true;
      cruise.start = clock.now - u;
      cruise.hold = hold ? u : -1;
      modeCamera.reset();
      return true;
    },
    state: () => ({ ...cruise, beat: useFerryRide.getState().cruise, lanterns: useFerryRide.getState().lanterns }),
  },
});
function board() {
  ferryAt(clock.now, ferryNow);
  if (cruise.on || !canBoard(ferryNow) || !startGameMode("ferry")) return;
  useFerryRide.setState({ riding: true, left: false, cruise: -1, lanterns: 0 });
  if (useGame.getState().earnStamp("korea.ferry")) useGame.getState().persist();
  sound("whistle", { gain: 0.4 });
}
function hopOff() {
  endCruise();
  releaseClock();
  useFerryRide.setState({ riding: false, left: false });
  if (riding()) endGameMode();
}

function freeHere() {
  const g = useGame.getState();
  return (
    g.world === "korea" &&
    g.scene === "hub" &&
    !g.paused &&
    !g.traveling &&
    !g.overlayLocked &&
    g.panel === "none" &&
    !useGameMode.getState().active
  );
}

type Prompt = { kind: "ferry"; ready: boolean; wait: number } | { kind: "show"; running: number } | { kind: "subway"; station: StationId; at: readonly [number, number] } | null;
/** Mid-span on the bridge deck. */
const SHOW_SPOT = [KOREA_BRIDGE.x, 34] as const;
/** "Night Bridge": which ends of the deck this walk has touched (bits). */
let crossed = 0;
const near = (p: readonly [number, number], r: number) => Math.hypot(runtime.x - p[0], runtime.z - p[1]) < r;

/** Any of an action's keys is down (the walking keys or J/L steer the ferry). */
const down = (list: readonly string[]) => {
  for (let i = 0; i < list.length; i++) if (keys.has(list[i])) return true;
  return false;
};
const BEAT_LINES = [
  "Out through the water gate",
  "Off the edge of the map",
  "Seoul on the clouds, under three bridges",
  "Steer into the lanterns · Space releases yours",
  "Magpies build the bridge of Chilseok",
  "Home through the gate",
];
function FerryHud() {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  const beat = useFerryRide((s) => s.cruise);
  const lanterns = useFerryRide((s) => s.lanterns);
  const short = useFerryRide((s) => s.short);
  // The short loop is on offer once the cruise has been seen.
  const seen = useGame((s) => s.save.memories.includes(stampMemory("korea.silver-river")));
  if (hidden) return null;
  const out = beat >= 0;
  const lanternBeat = beat === 3;
  const steer = (v: number) => ({
    onPointerDown: () => void (cruise.steer = v),
    onPointerUp: () => void (cruise.steer = 0),
    onPointerLeave: () => void (cruise.steer = 0),
    onPointerCancel: () => void (cruise.steer = 0),
  });
  return (
    <Html
      onOcclude={screenOverlayNoOcclude}
      fullscreen
      portal={portal}
      zIndexRange={[70, 70]}
      style={{ pointerEvents: "none" }}
      calculatePosition={(_, __, size) => [size.width / 2, size.height / 2]}
    >
      <section className="workout-game" aria-label="Han River ferry" onPointerDown={(e) => e.stopPropagation()}>
        <header className="workout-top">
          <div>
            <strong>{out ? <>Silver River · <i lang="ko" style={{ fontStyle: "normal" }}>은하수</i></> : "Han River ferry"}</strong>
            <span role="status">
              {out ? BEAT_LINES[beat] : short ? "A loop of the river and back to the pier" : "Stay aboard: it sails out through the water gate"}
            </span>
            {out && lanterns > 0 && <span>{` · ${lanterns} ${lanterns === 1 ? "lantern" : "lanterns"}`}</span>}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {seen && !out && (
              <button
                className="workout-close"
                aria-pressed={short}
                onClick={() => {
                  cruise.armed = false;
                  useFerryRide.setState({ short: !short });
                }}
              >
                {short ? "Full cruise" : "Short loop"}
              </button>
            )}
            <button className="workout-close" onClick={hopOff}>
              Hop off
            </button>
          </div>
        </header>
        {lanternBeat && (
          <div className="workout-foot" style={{ gap: 8 }}>
            <button className="workout-tap" style={{ minWidth: 56, padding: "0 14px" }} aria-label="Drift to port" {...steer(-1)}>
              ◀
            </button>
            <button className="workout-tap" onClick={() => void (cruise.release = true)}>
              Release a lantern
            </button>
            <button className="workout-tap" style={{ minWidth: 56, padding: "0 14px" }} aria-label="Drift to starboard" {...steer(1)}>
              ▶
            </button>
          </div>
        )}
      </section>
    </Html>
  );
}

const followTarget = { x: 0, y: 0.4, z: 0 };
const modeCamera = new ModeCamera();
/** Per beat: where the camera stands from the ferry, how much it shows,
 * the look point's shift toward the camera and its height above the deck
 * (a raised look point sets the ferry low in the frame, under the sky). */
type Shot = readonly [direction: THREE.Vector3Tuple, visible: number, lift: number, raise: number];
const SHOTS: readonly Shot[] = [
  // From the west bank: the bridge lifting, the gate's lanterns, the sky beyond.
  [[-85, 60, 38], 26, 0, 1.5],
  // Ahead of the bow, looking back: the island, the gate and the falls.
  [[105, 30, 26], 34, 0, 5],
  // From the south: the skyline across the frame, bridges passing overhead.
  [[-34, 30, 92], 40, 0, 7],
  // Close and high: lanterns around the hull.
  [[56, 70, 78], 19, 1.5, 0],
  // Astern and low: the magpie bridge ahead, the island beyond it.
  [[56, 24, -83], 32, 0, 6],
  // Astern again: the lit island, the gate, fireworks.
  [[104, 30, 30], 44, 0, 7],
];
/** On the timetable: the village's own angle, close in. */
const HOME_SHOT: Shot = [[70, 85, 95], 15, 1.5, 0];
const STEADY: Shot = [[70, 85, 95], 22, 1.5, 0];
const motionQuery = typeof window === "undefined" ? null : window.matchMedia("(prefers-reduced-motion: reduce)");
export const reducedMotion = () => !!motionQuery?.matches;
const xAxis = new THREE.Vector3(1, 0, 0);
/** A bridge leaf: hinge on a bank at `z`, reaching across, lifted by `angle`. */
function setLeaf(z: number, yaw: number, angle: number) {
  quat.setFromAxisAngle(up, yaw).multiply(rot.setFromAxisAngle(xAxis, -angle));
  root.compose(pos.set((BRIDGE_X0 + BRIDGE_X1) / 2, 0.185, z), quat, one);
}
// The cruise's set is its own chunk, fetched when the visitor reaches the
// pier and mounted while they ride. A plain state update mounts it (not a
// Suspense retry, which a busy frame loop can starve for a long time).
let silverRiverLoading: Promise<ComponentType> | null = null;
const loadSilverRiver = () => (silverRiverLoading ??= import("./SilverRiver").then((m) => m.SilverRiver));

export function HanRiverLife() {
  const boxRef = useRef<THREE.InstancedMesh>(null),
    cylRef = useRef<THREE.InstancedMesh>(null),
    mistRef = useRef<THREE.InstancedMesh>(null);
  // Same parameters as the sky's cloud billboards: the same program.
  const mist = useMemo(() => (mistMaterial ??= Object.assign(cloudLikeMaterial(), { opacity: 0.86 })), []);
  const worldActive = useWorldActive();
  const ride = useGameMode((s) => s.active?.id === "ferry");
  const [prompt, setPrompt] = useState<Prompt>(null);
  // The set mounts when the rider boards and stays until they step off.
  const [Set, setSet] = useState<ComponentType | null>(null);
  const poll = useRef(0);
  useLayoutEffect(() => {
    meshes.box = boxRef.current!;
    meshes.cyl = cylRef.current!;
    const color = new THREE.Color();
    for (const geo of ["box", "cyl"] as const) colors[geo].forEach((c, i) => meshes[geo].setColorAt(i, color.set(c)));
    MIST.forEach((_, i) => mistRef.current!.setColorAt(i, WHITE));
    root.identity();
    writeSlots(meshes, staticSlots);
    for (const geo of ["box", "cyl"] as const) {
      meshes[geo].instanceMatrix.needsUpdate = true;
      if (meshes[geo].instanceColor) meshes[geo].instanceColor!.needsUpdate = true;
    }
  }, []);
  useFrame(({ clock: c, camera, size, scene }, delta) => {
    if (!worldActive || !boxRef.current || !cylRef.current || !mistRef.current) return;
    const t = c.elapsedTime,
      dt = Math.min(delta, 0.5);
    clock.now = t;
    // The mist faces the camera and takes the haze's colour, sunlit by day.
    {
      const e = mistRef.current.instanceMatrix.array,
        m = camera.matrixWorld.elements;
      for (let i = 0; i < MIST.length; i++) {
        const puff = MIST[i],
          w = puff[3],
          o = i * 16,
          breathe = w * (1 + 0.04 * Math.sin(t * 0.4 + i * 1.9)) * (i % 2 ? 1 : -1);
        for (let k = 0; k < 3; k++) {
          e[o + k] = m[k] * breathe;
          e[o + 4 + k] = m[4 + k] * w;
          e[o + 8 + k] = m[8 + k];
        }
        e[o + 12] = puff[0];
        e[o + 13] = puff[1];
        e[o + 14] = puff[2];
        e[o + 15] = 1;
      }
      mistRef.current.instanceMatrix.needsUpdate = true;
      const fog = scene.fog as THREE.Fog | null;
      if (fog) mist.color.copy(fog.color).lerp(WHITE, 0.6 - 0.42 * sampleDaylight(daylightClock.hour).night);
    }
    // Ferry (and a rider on its aft deck): on its timetable, or out on the
    // Silver River when a rider stayed aboard past the east end.
    ferryAt(t, ferryNow);
    const second = ((t % FERRY_CYCLE) + FERRY_CYCLE) % FERRY_CYCLE;
    const state = useFerryRide.getState();
    if (ride && !cruise.on && cruise.hold < 0) {
      if (!state.short && cruise.ready && second >= 10 && second < CRUISE_LEAVE) cruise.armed = true;
      if (cruise.armed && second >= CRUISE_LEAVE && second < CRUISE_LEAVE + 20) {
        cruise.on = true;
        cruise.start = t - (second - CRUISE_LEAVE);
        cruise.hourFrom = daylightClock.hour;
      } else if (second >= CRUISE_LEAVE) cruise.armed = false;
    }
    let pose: FerryState = ferryNow,
      bank = 0;
    if (cruise.on) {
      if (cruise.hold >= 0) cruise.start = t - cruise.hold;
      cruise.u = t - cruise.start;
      if (cruise.u >= CRUISE_SECONDS || !ride) endCruise();
      else {
        cruise.steer = Math.max(-1, Math.min(1, cruise.steer));
        const input =
          cruise.steer ||
          touch.x ||
          (down(KEYMAP.right) || down(KEYMAP.lookRight) ? 1 : 0) - (down(KEYMAP.left) || down(KEYMAP.lookLeft) ? 1 : 0);
        cruise.drift += (input * CRUISE_DRIFT - cruise.drift) * (1 - Math.exp(-dt * 1.6));
        const before = cruiseNow.heading;
        pose = cruiseAt(cruise.u, cruiseNow, cruise.drift);
        cruise.s = cruiseNow.s;
        // Lean into the turns a little.
        const turn = Math.atan2(Math.sin(pose.heading - before), Math.cos(pose.heading - before));
        bank = Math.max(-0.07, Math.min(0.07, (turn / Math.max(dt, 1e-3)) * -0.35)) * driftShare(cruise.s);
        // Dusk falls past the gate and holds until the rider steps off.
        daylightClock.heldBy = HELD;
        daylightClock.hour = cruiseHour(cruise.s, cruise.hourFrom);
        const beat = beatAt(cruise.s);
        if (state.cruise !== beat) {
          useFerryRide.setState({ cruise: beat });
          if (beat === 5) cue("travel-arrive");
        }
        // The real fountain is running as the ferry comes home.
        if (cruise.u > CRUISE_SECONDS - 3) startFountainShow(t);
      }
    }
    cruise.x = pose.x;
    cruise.z = pose.z;
    cruise.heading = pose.heading;
    const sway = Math.sin(t * 0.9) * 0.012 + bank;
    setRoot(pose.x, Math.sin(t * 1.3) * 0.03, pose.z, pose.heading, sway);
    writeSlots(meshes, ferrySlots);
    // The bridge lifts for a ferry bound for the gate, and for its return.
    const lifted = (cruise.armed || cruise.on) && pose.x > 44 && pose.x < 96 ? 1 : 0;
    cruise.lift += (lifted - cruise.lift) * (1 - Math.exp(-dt * 1.1));
    const angle = cruise.lift * cruise.lift * (3 - 2 * cruise.lift) * 1.27;
    setLeaf(MOUTH.z0 - 0.03, 0, angle);
    writeSlots(meshes, leafSlots[0]);
    setLeaf(MOUTH.z1 + 0.03, Math.PI, angle);
    writeSlots(meshes, leafSlots[1]);
    if (ride) {
      const sin = Math.sin(pose.heading),
        cos = Math.cos(pose.heading);
      runtime.x = pose.x + sin * FERRY_RIDER_Z;
      runtime.z = pose.z + cos * FERRY_RIDER_Z;
      runtime.heading = pose.heading + Math.PI / 2;
      followTarget.x = pose.x;
      followTarget.z = pose.z;
      // Each beat has its own shot; reduced motion keeps one steady view.
      const shot = !cruise.on ? HOME_SHOT : reducedMotion() ? STEADY : SHOTS[beatAt(cruise.s)];
      const settle = cruise.hold >= 0 ? 1e3 : dt;
      modeCamera.aim(shot[0], shot[1], shot[2], settle);
      followTarget.y += (0.4 + shot[3] - followTarget.y) * (1 - Math.exp(-settle * 1.2));
      modeCamera.frame(camera, size.width, size.height, followTarget, modeCamera.visible, dt, modeCamera.lift);
      // Back at the pier after the loop: step off.
      if (!cruise.on) {
        if (!state.left && ferryNow.boardingLeft === 0) useFerryRide.setState({ left: true });
        else if (state.left && ferryNow.boardingLeft > 0) {
          sound("chime", { gain: 0.4 });
          hopOff();
        }
      }
    }
    // Swan boats.
    for (let i = 0; i < SWANS.length; i++) {
      const s = SWANS[i];
      const a = s.phase + t * s.speed;
      const x = s.cx + Math.cos(a) * s.rx,
        z = s.cz + Math.sin(a) * s.rz;
      const dx = -Math.sin(a) * s.rx * Math.sign(s.speed),
        dz = Math.cos(a) * s.rz * Math.sign(s.speed);
      setRoot(x, Math.sin(t * 2 + i) * 0.025, z, Math.atan2(dx, dz), Math.sin(t * 1.7 + i) * 0.03);
      writeSlots(meshes, swanSlots[i]);
    }
    // Cyclists.
    for (let i = 0; i < CYCLISTS.length; i++) {
      const c2 = CYCLISTS[i];
      onLoop(CYCLE_LOOPS[c2.loop], c2.offset + t * c2.speed, placed);
      setRoot(placed.x, 0.0, placed.z, placed.heading);
      writeSlots(meshes, bikeSlots[i]);
      const crank = t * c2.speed * 2.6 + i;
      const legs = legSlots[i];
      writeLeg(meshes, legs[0], legs[1], 1, crank);
      writeLeg(meshes, legs[2], legs[3], -1, crank + Math.PI);
    }
    meshes.box.instanceMatrix.needsUpdate = true;
    meshes.cyl.instanceMatrix.needsUpdate = true;
    // Prompts: a few times a second.
    poll.current += delta;
    if (poll.current < 0.15) return;
    poll.current = 0;
    // Walking the deck from bank to bank after dark is the Night Bridge stamp.
    const onDeck = Math.abs(runtime.x - KOREA_BRIDGE.x) < KOREA_BRIDGE.half && runtime.z > 21.5 && runtime.z < 44.5;
    if (!onDeck || ride || sampleDaylight(daylightClock.hour).night < SHOW_DUSK) crossed = 0;
    else {
      crossed |= runtime.z < 25 ? 1 : runtime.z > 41 ? 2 : 0;
      if (crossed === 3) useGame.getState().earnStamp("korea.bridge");
    }
    let next: Prompt = null;
    if (freeHere() && !useGame.getState().near) {
      if (near(FERRY_BOARD, 2.2)) next = { kind: "ferry", ready: canBoard(ferryNow), wait: Math.ceil(ferryNow.backIn) };
      else if (near(SHOW_SPOT, 3)) {
        const night = sampleDaylight(daylightClock.hour).night;
        next = { kind: "show", running: Math.ceil(showLeft(t, night)) };
      } else {
        const e = entranceNear(runtime.x, runtime.z);
        if (e) next = { kind: "subway", station: e.station, at: [e.x, e.z] };
      }
    }
    setPrompt((old) =>
      old?.kind === next?.kind &&
      (old === null ||
        (old.kind === "ferry" && next?.kind === "ferry" && old.ready === next.ready && old.wait === next.wait) ||
        (old.kind === "show" && next?.kind === "show" && old.running === next.running) ||
        (old.kind === "subway" && next?.kind === "subway" && old.station === next.station))
        ? old
        : next,
    );
  });
  useEffect(() => {
    if (ride) {
      modeCamera.reset();
      followTarget.y = 0.4;
      let live = true;
      void loadSilverRiver().then((component) => live && setSet(() => component));
      return () => {
        live = false;
      };
    }
    // The set outlives the ride by a moment: the camera is still leaving.
    const timer = window.setTimeout(() => setSet(null), 3000);
    return () => window.clearTimeout(timer);
  }, [ride]);
  // Fetch the set's chunk as soon as the pier's prompt shows.
  const atPier = prompt?.kind === "ferry";
  useEffect(() => {
    if (atPier) void loadSilverRiver();
  }, [atPier]);
  const inHub = useGame((s) => s.scene === "hub");
  const atSubway = prompt?.kind === "subway";
  useEffect(() => {
    if (atSubway) void loadSubway();
  }, [atSubway]);
  // Any way the ride ends clears its state and hands the sky's hour back.
  useEffect(
    () =>
      useGameMode.subscribe((s) => {
        if (s.active?.id === "ferry" || !useFerryRide.getState().riding) return;
        endCruise();
        releaseClock();
        useFerryRide.setState({ riding: false, left: false });
      }),
    [],
  );
  useEffect(() => () => hopOff(), []);
  // Space (or the use key) releases a lantern out on the Silver River.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(is("act", e.key) || is("interact", e.key)) || e.repeat || !cruise.on || (e.target instanceof Element && e.target.closest("button"))) return;
      cruise.release = true;
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // Decided by where the player stands, not by the polled prompt: the
  // prompt can be a frame stale.
  const act = () => {
    if (near(FERRY_BOARD, 2.2)) return board();
    const e = entranceNear(runtime.x, runtime.z);
    if (e) return goDown(e.station);
    if (!near(SHOW_SPOT, 3)) return;
    const night = sampleDaylight(daylightClock.hour).night;
    if (showLeft(clock.now, night) > 0) return;
    startFountainShow(clock.now);
    sound("chime", { gain: 0.45 });
    setPrompt({ kind: "show", running: Math.ceil(showLeft(clock.now, night)) });
  };
  const latest = useRef(act);
  latest.current = act;
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !is("interact", e.key) ||
        e.repeat ||
        e.isComposing ||
        (e.target instanceof HTMLElement && (e.target.matches("input,textarea,select") || e.target.isContentEditable)) ||
        !freeHere() ||
        useGame.getState().near
      )
        return;
      const onPier = near(FERRY_BOARD, 2.2),
        onBridge = near(SHOW_SPOT, 3);
      if (!onPier && !onBridge && !entranceNear(runtime.x, runtime.z)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      latest.current();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const label =
    prompt?.kind === "ferry"
      ? prompt.ready
        ? "Ride the ferry"
        : `Ferry back in ${prompt.wait}s`
      : prompt?.kind === "show"
        ? prompt.running
          ? `Fountain show · ${prompt.running}s`
          : "Start the fountain show"
        : prompt?.kind === "subway"
          ? "Go down · 지하철 5"
          : "";
  const enabled = prompt?.kind === "ferry" ? prompt.ready : prompt?.kind === "show" ? !prompt.running : prompt?.kind === "subway";
  const at = prompt?.kind === "ferry" ? FERRY_BOARD : prompt?.kind === "subway" ? prompt.at : SHOW_SPOT;
  return (
    <group name="han-river-life">
      <instancedMesh ref={boxRef} args={[boxGeometry, material, counts.box]} frustumCulled={false} receiveShadow dispose={null} />
      <instancedMesh ref={cylRef} args={[cylGeometry, material, counts.cyl]} frustumCulled={false} receiveShadow dispose={null} />
      <mesh name="han-river-out" geometry={riverOut} material={riverOutMaterials} frustumCulled={false} receiveShadow dispose={null} />
      <instancedMesh ref={mistRef} args={[mistGeometry, mist, MIST.length]} frustumCulled={false} renderOrder={1} dispose={null} />
      {Set && <Set />}
      {ride && <FerryHud />}
      {prompt && !ride && inHub && (
        <Html position={[at[0], 2.2, at[1]]} center zIndexRange={[19, 0]}>
          <button
            type="button"
            className="side-quest-action"
            disabled={!enabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={act}
          >
            {label}
            {enabled && <KeyHint action="interact" />}
          </button>
        </Html>
      )}
    </group>
  );
}
