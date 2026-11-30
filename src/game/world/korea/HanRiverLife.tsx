import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { create } from "zustand";
import { runtime, useGame } from "../../core/store";
import { keys, touch } from "../../core/input";
import { stampMemory } from "../../core/passport";
import { cue } from "../../core/audio/cues";
import { claimEscape, endGameMode, startGameMode, useGameMode } from "../../core/gameMode";
import { sound } from "../../core/sound";
import { daylightClock } from "../../core/timeOfDay";
import { sampleDaylight } from "../../core/daylight";
import {
  CRUISE_DRIFT,
  CRUISE_LEAVE,
  CRUISE_SECONDS,
  FERRY_CYCLE,
  MOUTH,
  RIBBON_HALF,
  RIBBON_SPAN,
  RIVER_Y,
  cruisePoint,
  beatAt,
  coastX,
  cruiseAt,
  driftShare,
  type CruiseState,
  FERRY_BOARD,
  FERRY_LENGTH,
  FERRY_PIER_X,
  FERRY_WIDTH,
  PICNIC_MATS,
  PICNIC_SEATS,
  PICNIC_SEAT_Y,
  RAMEN_COOKER,
  SWANS,
  canBoard,
  nearFerry,
  onPier,
  showLeft,
  startFountainShow,
  ferryAt,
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
import {
  FILM_NIGHT,
  HAND_BACK,
  HOME_SHOT,
  cruisePace,
  cruiseShot,
  filmHour,
  handBackHour,
  mixShot,
  shotDirection,
  steadyShot,
  villageDuck,
} from "../../core/cruiseFilm";
import { audio } from "../../core/audio/live";
import { playerPose } from "../character/playerPose";
import type { Pose } from "../character/locomotion";
import { exposeQa } from "../../../stage/qa";
import { KEYMAP, is } from "../../core/keymap";
import { KeyHint } from "../../ui/KeyHint";
import { entranceNear, type StationId } from "../../core/subway";
import { goDown, loadSubway } from "./subwayEntry";

/**
 * Han River life in two instanced meshes (boxes and cylinders, two draws,
 * no shadow casting): a ferry you can ride, pedal swans (the lane cyclists
 * are world/bike/cyclists), picnic mats with stools for the picnickers (core/npcRoutines)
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
    // Crossed legs down to the mat (top 0.245), so the stool reads as one.
    for (const tilt of [0.55, -0.55]) statics.push(box([sx + dx, (PICNIC_SEAT_Y + 0.225) / 2, sz], [0.28, (PICNIC_SEAT_Y - 0.26) / Math.cos(tilt), 0.025], "#5c6466", [tilt, 0, 0]));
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

// --- Where the bank's road and cycle lanes end ---------------------------
// The riverside road (env/roads.ts, x -14.5..64.5 at z 18.7) and the north
// cycle lane beside it dive under the banks through a tunnel portal at
// each end; the bridge's cycle lane crosses the road and the south
// promenade to the bank lanes on painted crossings, beside a zebra; the
// south lane runs on to the east walk. Walk solids: KoreaWorldEnvironment's
// KOREA_PARK_OBSTACLES (move them with the portals).
for (const [face, out] of [
  [-14.5, -1],
  [64.5, 1],
] as const) {
  const deep = 6;
  statics.push(box([face + out * (deep / 2 + 0.2), 1.35, 17.15], [deep, 2.7, 6.3], "#86a06a"));
  statics.push(box([face + out * 0.2, 1.55, 17.15], [0.4, 2.9, 6.5], "#a9ab9d"));
  statics.push(box([face + out * 0.2, 3.05, 17.15], [0.6, 0.18, 6.7], "#c1bdac"));
  statics.push(box([face - out * 0.03, 1.22, 17.57], [0.08, 2.05, 5.45], "#1c2125"));
  statics.push(box([face - out * 0.06, 2.4, 17.57], [0.12, 0.3, 5.7], "#8c958b"));
  // The wing wall on the open (north) side, stepping down.
  statics.push(box([face - out * 0.7, 0.75, 14.1], [1.4, 1.1, 0.3], "#a9ab9d"));
}
// Cycle crossings: red with white dashed edges, over the road (y on its
// crown) and over the south promenade.
for (const [z0, z1, y] of [
  [16.75, 20.9, 0.252],
  [45.1, 49.05, 0.25],
] as const) {
  statics.push(box([10, y, (z0 + z1) / 2], [1.5, 0.01, z1 - z0], "#a27d72"));
  for (let z = z0 + 0.25; z < z1 - 0.1; z += 0.55)
    for (const dx of [-0.7, 0.7]) statics.push(box([10 + dx, y + 0.004, z], [0.08, 0.01, 0.3], "#e8e4d6"));
}
// A zebra from the bridge's walk over the road to the plaza side.
for (let k = 0; k < 6; k++) statics.push(box([12.1, 0.254, 17.45 + k * 0.55], [1.6, 0.01, 0.3], "#ece8dc"));
// The south cycle lane on to the walk by the airport (env slabs end at 52).
statics.push(box([60, 0.188, 50], [16, 0.04, 1.9], "#a27d72"));
for (let x = 43; x < 68; x += 2) statics.push(box([x, 0.216, 50], [0.8, 0.012, 0.06], "#d9ceac"));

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
/** The aft bench: seat top above the ferry's root, and where a seated
 * rider's hips are (ferry-local z). */
const BENCH_TOP = 0.44;
const SEAT_Z = -2.06;
/** The gap in the port rail the gangway meets (ferry-local z). */
const GANGWAY_Z = -0.33;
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
  // Rails around the open aft deck, with a gap to port (the pier side)
  // for the gangway.
  for (const side of [-1, 1]) {
    const x = side * (W / 2 - 0.05);
    if (side > 0) a.push(box([x, 0.45, -0.95], [0.04, 0.04, 3.4], "#d9d6c8"));
    else {
      a.push(box([x, 0.45, -1.7], [0.04, 0.04, 1.9], "#d9d6c8"));
      a.push(box([x, 0.45, 0.43], [0.04, 0.04, 0.65], "#d9d6c8"));
    }
    for (let k = 0; k < 5; k++) if (side > 0 || k !== 3) a.push(box([x, 0.3, -2.55 + k * 0.8], [0.04, 0.32, 0.04], "#d9d6c8"));
  }
  a.push(box([0, 0.45, -2.68], [W - 0.1, 0.04, 0.04], "#d9d6c8"));
  // Life rings, and a slatted bench across the aft deck facing forward
  // (seat top at BENCH_TOP: a seated rider's hips).
  for (const side of [-1, 1]) a.push(cyl([side * (W / 2 + 0.01), -0.3, -1.5], [0.18, 0.05, 0.18], "#e8743b", [0, 0, Math.PI / 2]));
  a.push(box([0, BENCH_TOP - 0.04, SEAT_Z - 0.04], [1.3, 0.08, 0.38], "#8a6a48"));
  a.push(box([0, BENCH_TOP + 0.21, SEAT_Z - 0.25], [1.3, 0.3, 0.05], "#7a5a3c", [-0.12, 0, 0]));
  for (const side of [-1, 1]) a.push(box([side * 0.56, (BENCH_TOP + 0.14) / 2, SEAT_Z - 0.06], [0.06, BENCH_TOP - 0.14, 0.32], "#5c6466"));
  return a;
})();
/** The gangway, lowered to the pier while the ferry is alongside. */
const gangway: Part[] = [
  box([-1.24, 0.19, GANGWAY_Z], [0.56, 0.05, 0.66], "#9a7b58"),
  box([-1.24, 0.42, GANGWAY_Z + 0.34], [0.5, 0.03, 0.03], "#d9d6c8"),
  box([-1.24, 0.42, GANGWAY_Z - 0.34], [0.5, 0.03, 0.03], "#d9d6c8"),
];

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
const gangwaySlots = gangway.map(slot);
const leafSlots = [leaf.map(slot), leaf.map(slot)];
const swanSlots = SWANS.map((s) => swan(s.color).map(slot));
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
// unrolls from that lip: the Silver River. The ribbon carries the basin's
// own water uv on: u runs on in metres / 74 from the channel's lip, so the
// ripples flow along it, and v is 0 at both banks (foam) and 0.14 down the
// middle, as in the channel. East of the bridge and under v 0.28 the
// material's rainbow term is zero: it is the same water as the basin.
export const RIBBON_STEPS = 420;
const MOUTH_INDICES = 12;
/** Vertices across each ribbon row (bank, shoal, middle, shoal, bank). */
export const RIBBON_ACROSS = 5;
const ROW_INDICES = (RIBBON_ACROSS - 1) * 6;
const ACROSS_V = [0, 0.08, 0.14, 0.08, 0] as const;
const smooth01 = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
/** The ribbon's half-width at path fraction `s`: the channel's at the lip,
 * breathing wider through the lantern field. */
export function ribbonHalf(s: number, i: number, n: number) {
  const lantern = smooth01((s - 0.49) / 0.06) * (1 - smooth01((s - 0.73) / 0.06));
  return 3 + (RIBBON_HALF + 2 * lantern - 3) * smooth01(Math.min(i, n - i) / 28);
}
export const riverOut = (() => {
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
    at: Placed = { x: 0, z: 0, heading: 0 },
    uLip = (lip.x + 12) / 74;
  let arc = 0,
    px = lip.x,
    pz = lip.z;
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    cruisePoint(s, at);
    arc += Math.hypot(at.x - px, at.z - pz);
    px = at.x;
    pz = at.z;
    const half = ribbonHalf(s, i, n);
    // The homeward leg lies a hair lower where the two legs share the lip.
    const y = RIVER_Y - 0.01 - 0.035 * smooth01((s - 0.5) / 0.1);
    const sin = Math.sin(at.heading),
      cos = Math.cos(at.heading);
    for (let k = 0; k < RIBBON_ACROSS; k++) {
      const side = (k / (RIBBON_ACROSS - 1)) * 2 - 1;
      positions.push(at.x - cos * side * half, y, at.z + sin * side * half);
      uvs.push(uLip + arc / 74, ACROSS_V[k]);
    }
    if (i < n) {
      const a = 6 + i * RIBBON_ACROSS;
      // Wound to face up (rows run port to starboard).
      for (let q = 0; q < RIBBON_ACROSS - 1; q++)
        indices.push(a + q, a + q + 1, a + q + RIBBON_ACROSS, a + q + 1, a + q + 1 + RIBBON_ACROSS, a + q + RIBBON_ACROSS);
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
  if (end > first) riverOut.addGroup(MOUTH_INDICES + first * ROW_INDICES, (end - first) * ROW_INDICES, 1);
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
/** A bank of cloud across the lip, there only while the cruise runs: the
 * ferry sails through it out and home (it hides the set appearing, the
 * ribbon unrolling and the sky turning). */
const BANK: readonly (readonly [number, number, number, number])[] = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 0.618) % 1,
    b = (i * 0.414 + 0.3) % 1;
  return [LIP_MID + 0.5 + a * 8.5, RIVER_Y + 0.5 + b * 2.4, 37.6 + ((i * 0.53) % 1) * 6.6, 4.6 + ((i * 0.37) % 1) * 2.8] as const;
});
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
  rot = new THREE.Quaternion();
const ferryNow: FerryState = { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 };

function setRoot(x: number, y: number, z: number, heading: number, roll = 0, pitch = 0) {
  quat.setFromAxisAngle(up, heading);
  if (roll) quat.multiply(rot.setFromAxisAngle(dir.set(0, 0, 1), roll));
  if (pitch) quat.multiply(rot.setFromAxisAngle(dir.set(1, 0, 0), pitch));
  root.compose(pos.set(x, y, z), quat, one);
}
function writeSlots(meshes: Meshes, slots: readonly Slot[]) {
  for (const s of slots) meshes[s.geo].setMatrixAt(s.index, out.multiplyMatrices(root, s.local));
}
type Meshes = { box: THREE.InstancedMesh; cyl: THREE.InstancedMesh };
/** Set at mount; module-owned so the frame loop allocates nothing. */
const meshes = {} as Meshes;

// --- Ferry ride (hub mode "ferry") ---------------------------------------
/** `cruise`: -1 on the timetable, else the Silver River beat (CRUISE_BEATS).
 * `dip`: a hop-off masked by a dip to the haze is under way (its id). */
export const useFerryRide = create<{ riding: boolean; left: boolean; cruise: number; lanterns: number; short: boolean; first: boolean; dip: number }>(() => ({
  riding: false,
  left: false,
  cruise: -1,
  lanterns: 0,
  short: false,
  first: false,
  dip: 0,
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
  /** Back from the Silver River, still aboard (night holds to the pier). */
  home: false,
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
  /** The hour the rider boarded at: the sky drifts from it and back to it. */
  hourFrom: 12,
  ready: false,
  /** Bridge leaves: 0 down, 1 lifted. */
  lift: 0,
  /** QA: hold the cruise at this second. */
  hold: -1,
};
const cruiseNow: CruiseState = { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0, s: 0 };
const HELD = "silver-river";
/** Handing the sky back to the real hour after stepping off. */
const handBack = { on: false, t: 0, night: FILM_NIGHT, real: 12 };
function releaseClock() {
  handBack.on = false;
  if (daylightClock.heldBy === HELD) daylightClock.heldBy = null;
}
function startHandBack() {
  if (daylightClock.heldBy !== HELD) return;
  Object.assign(handBack, { on: true, t: 0, night: daylightClock.hour, real: cruise.hourFrom });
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

// --- The rider: walks aboard, sits, stands at the rail, walks off --------
type Spot = { x: number; z: number; deck: boolean };
/** Ferry-local spots (x to starboard... as the ferry's parts), and the pier's. */
const SEAT_SPOT: Spot = { x: 0, z: SEAT_Z - 0.05, deck: true };
const FRONT_SPOT: Spot = { x: 0, z: SEAT_Z + 0.42, deck: true };
const DECK_IN: Spot = { x: -0.55, z: GANGWAY_Z, deck: true };
const PIER_TIP: Spot = { x: FERRY_PIER_X - 0.3, z: 42.2, deck: false };
const PIER_END: Spot = { x: FERRY_BOARD[0], z: FERRY_BOARD[1], deck: false };
const RAIL_SPOTS: Record<-1 | 1, Spot> = { [-1]: { x: -0.6, z: -1.45, deck: true }, [1]: { x: 0.6, z: -1.45, deck: true } };
const rider = {
  x: 0,
  z: 0,
  heading: 0,
  onDeck: false,
  route: [] as Spot[],
  /** Sit once the route is walked; else stand, facing `face` (ferry-local). */
  sit: false,
  face: 0,
  seat: 0,
  rail: 0,
  side: 1 as -1 | 1,
  walk: 0,
  phase: 0,
  /** Seconds left of the two-hand lantern lift. */
  lift: 0,
  heave: 0,
  roll: 0,
  done: null as (() => void) | null,
  /** The ferry's pose last frame (the deck carries the rider). */
  fx: 0,
  fz: 0,
  fh: 0,
};
const spotWorld = (p: Spot, f: FerryState, out: { x: number; z: number }) => {
  if (!p.deck) return Object.assign(out, { x: p.x, z: p.z });
  const c = Math.cos(f.heading),
    sn = Math.sin(f.heading);
  out.x = f.x + p.x * c + p.z * sn;
  out.z = f.z - p.x * sn + p.z * c;
  return out;
};
const goal = { x: 0, z: 0 };
const carried: Spot = { x: 0, z: 0, deck: true };
const turnToward = (from: number, to: number, step: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-step, Math.min(step, d));
};
function riderBoard(f: FerryState) {
  Object.assign(rider, { x: runtime.x, z: runtime.z, heading: runtime.heading, onDeck: false, sit: true, seat: 0, rail: 0, walk: 0, lift: 0, done: null });
  // From the bank (or anywhere along the pier's reach) by way of the pier.
  rider.route = onPier(runtime.x, runtime.z) ? [PIER_TIP, DECK_IN, FRONT_SPOT] : [PIER_END, PIER_TIP, DECK_IN, FRONT_SPOT];
  rider.fx = f.x;
  rider.fz = f.z;
  rider.fh = f.heading;
}
function riderSeat(f: FerryState) {
  spotWorld(SEAT_SPOT, f, rider);
  Object.assign(rider, { heading: f.heading, onDeck: true, sit: true, seat: 1, rail: 0, walk: 0, done: null });
  rider.route = [];
  rider.fx = f.x;
  rider.fz = f.z;
  rider.fh = f.heading;
}
function riderStep(dt: number, f: FerryState) {
  if (rider.onDeck) {
    // Carried by the deck: same ferry-local spot, turned with it.
    const c0 = Math.cos(rider.fh),
      s0 = Math.sin(rider.fh),
      dx = rider.x - rider.fx,
      dz = rider.z - rider.fz;
    carried.x = dx * c0 - dz * s0;
    carried.z = dx * s0 + dz * c0;
    spotWorld(carried, f, rider);
    rider.heading += f.heading - rider.fh;
  } else if (rider.route.length && rider.route[0].deck && Math.hypot(rider.x - f.x, rider.z - f.z) > 7) riderSeat(f);
  rider.fx = f.x;
  rider.fz = f.z;
  rider.fh = f.heading;
  const walking = rider.route.length > 0 && rider.seat < 0.04;
  // Stand up before walking; sit once the route is done.
  const seatTo = rider.sit && !rider.route.length ? 1 : 0;
  rider.seat = seatTo > rider.seat ? Math.min(seatTo, rider.seat + dt / 0.6) : Math.max(seatTo, rider.seat - dt / 0.5);
  if (walking) {
    const next = rider.route[0];
    spotWorld(next, f, goal);
    const dx = goal.x - rider.x,
      dz = goal.z - rider.z,
      d = Math.hypot(dx, dz),
      speed = 1.55 * Math.min(1, 0.35 + rider.walk);
    if (d < 0.05 || d < speed * dt) {
      rider.x = goal.x;
      rider.z = goal.z;
      rider.onDeck = next.deck;
      rider.route.shift();
    } else {
      rider.x += (dx / d) * speed * dt;
      rider.z += (dz / d) * speed * dt;
      rider.heading = turnToward(rider.heading, Math.atan2(dx, dz), dt * 7);
    }
    rider.phase += dt * speed * 5.2;
  } else if (!rider.route.length) {
    if (rider.sit) {
      spotWorld(SEAT_SPOT, f, goal);
      const k = 1 - Math.exp(-dt * 6);
      rider.x += (goal.x - rider.x) * k;
      rider.z += (goal.z - rider.z) * k;
      rider.heading = turnToward(rider.heading, f.heading, dt * 4);
    } else if (rider.onDeck) rider.heading = turnToward(rider.heading, f.heading + rider.face, dt * 4);
    if (rider.done) {
      const done = rider.done;
      rider.done = null;
      done();
    }
  }
  rider.walk += ((walking ? 1 : 0) - rider.walk) * (1 - Math.exp(-dt * 9));
  const railTo = !rider.sit && !rider.route.length && rider.face !== 0 ? 1 : 0;
  rider.rail += (railTo - rider.rail) * (1 - Math.exp(-dt * 5));
  rider.lift = Math.max(0, rider.lift - dt);
}
function riderTo(route: Spot[], sit: boolean, face = 0, done: (() => void) | null = null) {
  rider.route = route;
  rider.sit = sit;
  rider.face = face;
  rider.done = done;
}
/** Every joint the rider's pose writes (locomotion's Pose numbers). */
const RIDER_KEYS = [
  "bob", "sway", "lean", "bank", "hipRoll", "hipYaw", "chestPitch", "chestYaw", "chestRoll",
  "headPitch", "headYaw", "headRoll", "hipL", "hipR", "kneeL", "kneeR", "ankleL", "ankleR",
  "armL", "armR", "spreadL", "spreadR", "elbowL", "elbowR",
] as const;
const mixTo = (a: number, b: number, k: number) => a + (b - a) * k;
/** The rider's whole pose while aboard (playerPose.override): a short walk
 * cycle on the gangway, seated on the aft bench, standing at the rail with
 * a hand on it, the two-hand lantern lift. No gait from the hull's motion. */
function riderPose(p: Pose) {
  for (const k of RIDER_KEYS) p[k] = 0;
  p.breath = 1;
  p.walk = 0;
  p.seat = 0;
  const t = clock.now,
    w = rider.walk,
    ph = rider.phase,
    sw = Math.sin(ph);
  if (w > 0.002) {
    p.hipL = sw * 0.42 * w;
    p.hipR = -sw * 0.42 * w;
    p.kneeL = (0.1 + 0.6 * Math.max(0, -Math.cos(ph))) * w;
    p.kneeR = (0.1 + 0.6 * Math.max(0, Math.cos(ph))) * w;
    p.ankleL = -0.12 * Math.max(0, Math.cos(ph)) * w;
    p.ankleR = -0.12 * Math.max(0, -Math.cos(ph)) * w;
    p.armL = -sw * 0.3 * w;
    p.armR = sw * 0.3 * w;
    p.elbowL = p.elbowR = 0.3 * w;
    p.bob = (Math.abs(Math.cos(ph)) - 0.5) * 0.024 * w;
    p.chestYaw = sw * 0.07 * w;
    p.walk = w;
  }
  // Standing still on a moving deck: weight settled, arms loose, breathing.
  const still = 1 - w;
  p.armL += 0.05 * still;
  p.armR += 0.05 * still;
  p.spreadL = p.spreadR = 0.07 * still;
  p.elbowL += 0.18 * still;
  p.elbowR += 0.18 * still;
  p.kneeL += 0.04 * still;
  p.kneeR += 0.04 * still;
  p.headYaw = 0.32 * Math.sin(t * 0.13) * still;
  p.headPitch = 0.06 * still;
  // A hand on the rail.
  const r = rider.rail * still;
  p.armR = mixTo(p.armR, 0.8, r);
  p.elbowR = mixTo(p.elbowR, 0.5, r);
  p.chestPitch += 0.06 * r;
  // Letting a lantern go: both hands up, eyes after it.
  const up = rider.lift > 0 ? Math.sin(Math.min(1, rider.lift / 1.1) * Math.PI) : 0;
  if (up > 0) {
    p.armL = mixTo(p.armL, 2.6, up);
    p.armR = mixTo(p.armR, 2.6, up);
    p.elbowL = mixTo(p.elbowL, 0.35, up);
    p.elbowR = mixTo(p.elbowR, 0.35, up);
    p.headPitch = mixTo(p.headPitch, -0.35, up);
  }
  // Seated on the bench: hips on the seat, hands on the knees.
  const k = smooth01(rider.seat);
  if (k > 0) {
    p.seat = k;
    p.hipL = mixTo(p.hipL, Math.PI / 2, k);
    p.hipR = mixTo(p.hipR, Math.PI / 2, k);
    p.kneeL = mixTo(p.kneeL, Math.PI / 2, k);
    p.kneeR = mixTo(p.kneeR, Math.PI / 2, k);
    p.ankleL = mixTo(p.ankleL, 0, k);
    p.ankleR = mixTo(p.ankleR, 0, k);
    p.armL = mixTo(p.armL, 0.7, k);
    p.armR = mixTo(p.armR, 0.7, k);
    p.elbowL = mixTo(p.elbowL, 0.55, k);
    p.elbowR = mixTo(p.elbowR, 0.55, k);
    p.spreadL = mixTo(p.spreadL, 0.12, k);
    p.spreadR = mixTo(p.spreadR, 0.12, k);
    p.lean = mixTo(p.lean, -0.05, k);
    p.bob = mixTo(p.bob, SEATED_BOB, k);
  }
  // The hull's heave and roll come through the body.
  p.bob += rider.heave / PLAYER_SCALE;
  p.chestRoll += rider.roll * 0.5;
  p.headRoll -= rider.roll * 0.3;
}
/** Avatar scale and the root drop that puts a seated rider's hips on the
 * bench (feet stay on the deck): a thigh's length (character units). */
const PLAYER_SCALE = 0.65;
const SEATED_BOB = -0.355;
const clearPose = () => {
  if (playerPose.override === riderPose) playerPose.override = null;
};

// --- Hop off, board, step off ---------------------------------------------
/** The village's sound bed held down while aboard (dB; 0 lets it go). */
let ducked = 0;
function duckVillage(db: number, tau = 1.2) {
  if (Math.abs(db - ducked) < 0.5) return;
  ducked = db;
  audio.holdDuck("ambience", db, tau);
}
function hopOff() {
  endCruise();
  cruise.home = false;
  clearPose();
  duckVillage(0, useFerryRide.getState().dip ? 0.05 : 1.3);
  useFerryRide.setState({ riding: false, left: false });
  if (riding()) endGameMode();
}
/** Hop off anywhere, masked: a dip to the haze covers the move back to the
 * pier, the sky's hand-back and the camera's. */
function hopOffMasked() {
  if (useFerryRide.getState().dip || !riding()) return;
  // 1: covering (the overlay fades in), 2: uncovering. The overlay's own
  // transitions move it on; the timers only catch a missed transitionend.
  useFerryRide.setState({ dip: 1 });
  dipWatch(0);
}
/** The overlay element (set by Dip). */
let dipEl: HTMLDivElement | null = null;
/** If the fade's transitionend never comes (a hidden tab), move on anyway,
 * but not while the fade is still visibly under way. */
function dipWatch(tries: number) {
  window.setTimeout(() => {
    if (useFerryRide.getState().dip !== 1) return;
    const o = dipEl ? parseFloat(getComputedStyle(dipEl).opacity) : 1;
    if (o > 0 && o < 0.98 && tries < 40) dipWatch(tries + 1);
    else dipHeld();
  }, tries ? 250 : 900);
}
function dipHeld() {
  if (useFerryRide.getState().dip !== 1) return;
  dipCovered();
  useFerryRide.setState({ dip: 2 });
  window.setTimeout(() => useFerryRide.getState().dip === 2 && useFerryRide.setState({ dip: 0 }), 1500);
}
function dipCovered() {
  if (daylightClock.heldBy === HELD) daylightClock.hour = cruise.hourFrom;
  releaseClock();
  hopOff();
}
/** Back alongside after the trip: off the bench, down the gangway, onto the
 * pier, and the mode ends where the walk did. */
function stepOff() {
  riderTo([FRONT_SPOT, DECK_IN, PIER_TIP, PIER_END], false, 0, () => {
    const active = useGameMode.getState().active;
    if (active?.id === "ferry") useGameMode.setState({ active: { ...active, position: [rider.x, rider.z], heading: rider.heading } });
    sound("chime", { gain: 0.4 });
    startHandBack();
    hopOff();
  });
}
exposeQa({
  ferry: () => ferryAt(clock.now, { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 }),
  cruise: {
    /** Jump to second `u` of the cruise and hold there (pass false to run on). */
    seek(u: number, hold = true) {
      if (!riding()) return false;
      cruise.armed = true;
      cruise.on = true;
      cruise.home = false;
      cruise.start = clock.now - u;
      cruise.hold = hold ? u : -1;
      // The rider where that beat has them: at the rail for the lanterns.
      const beat = beatAt(cruiseAt(cruisePace(u), past).s);
      useFerryRide.setState({ cruise: beat });
      riderSeat(ferryNow);
      if (beat === 3) {
        spotWorld(RAIL_SPOTS[rider.side], ferryNow, rider);
        Object.assign(rider, { sit: false, seat: 0, face: (rider.side * Math.PI) / 2, rail: 1, heading: ferryNow.heading + (rider.side * Math.PI) / 2 });
      }
      return true;
    },
    state: () => ({ ...cruise, beat: useFerryRide.getState().cruise, lanterns: useFerryRide.getState().lanterns }),
    /** The live camera's direction, framed width and the sky's hour. */
    cam: () => ({ x: film.seen.x, y: film.seen.y, z: film.seen.z, span: film.span, hour: daylightClock.hour, held: daylightClock.heldBy }),
    rider: () => ({ x: rider.x, z: rider.z, seat: rider.seat, rail: rider.rail, walk: rider.walk, onDeck: rider.onDeck, route: rider.route.length, posed: playerPose.override !== null }),
    hopOff: hopOffMasked,
  },
});
const readyToBoard = (f: FerryState) => canBoard(f) && f.boardingLeft > BOARD_LEAD;
/** Seconds of boarding left that the walk aboard needs. */
const BOARD_LEAD = 4;
function board() {
  ferryAt(clock.now, ferryNow);
  if (cruise.on || !readyToBoard(ferryNow) || !startGameMode("ferry")) return;
  const seen = useGame.getState().save.memories.includes(stampMemory("korea.silver-river"));
  useFerryRide.setState({ riding: true, left: false, cruise: -1, lanterns: 0, first: !seen });
  cruise.home = false;
  cruise.hourFrom = daylightClock.hour;
  riderBoard(ferryNow);
  playerPose.override = riderPose;
  film.adopt = true;
  if (useGame.getState().earnStamp("korea.ferry")) useGame.getState().persist();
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
/** One line per beat: a caption on the first cruise, read out on every one. */
const BEAT_LINES = [
  "Out through the water gate",
  "Off the edge of the map",
  "Seoul on the clouds, under three bridges",
  "Lanterns on the water",
  "Magpies build the bridge of Chilseok",
  "Home through the gate",
];
const SR_ONLY = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;
const CAPTION = {
  position: "absolute",
  left: "50%",
  bottom: "calc(84px + env(safe-area-inset-bottom, 0px))",
  transform: "translateX(-50%)",
  maxWidth: "min(88vw, 560px)",
  textAlign: "center",
  color: "#f6f3ea",
  font: "500 15px/1.35 var(--font-ui, system-ui, sans-serif)",
  letterSpacing: "0.01em",
  textShadow: "0 1px 2px rgba(0,0,0,.55), 0 0 14px rgba(0,0,0,.35)",
  opacity: 0,
  pointerEvents: "none",
} as const;
/** A line that fades in, holds and fades out (2.8 s), no stylesheet. */
function Caption({ text, ms = 2800, lift = 0 }: { text: string; ms?: number; lift?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const still = reducedMotion();
    const a = ref.current?.animate(
      [
        { opacity: 0, transform: `translateX(-50%) translateY(${still ? 0 : 6}px)` },
        { opacity: 1, transform: "translateX(-50%) translateY(0)", offset: 0.14 },
        { opacity: 1, transform: "translateX(-50%) translateY(0)", offset: 0.82 },
        { opacity: 0, transform: "translateX(-50%) translateY(0)" },
      ],
      { duration: ms, fill: "forwards", easing: "ease-out" },
    );
    return () => a?.cancel();
  }, [text, ms]);
  return (
    <div ref={ref} style={lift ? { ...CAPTION, bottom: `calc(${84 + lift}px + env(safe-area-inset-bottom, 0px))` } : CAPTION}>
      {text}
    </div>
  );
}
function FerryHud() {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  const ride = useGameMode((s) => s.active?.id === "ferry");
  const { cruise: beat, lanterns, first, left, dip } = useFerryRide();
  // The ghost button fades back after three seconds without input.
  const [quiet, setQuiet] = useState(false);
  const lanternBeat = beat === 3;
  useEffect(() => {
    let timer = 0;
    const poke = () => {
      setQuiet(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setQuiet(true), 3000);
    };
    // Out among the lanterns a tap on the world releases one.
    const tap = () => lanternBeat && releaseLantern();
    poke();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    for (const e of events) window.addEventListener(e, poke);
    gl.domElement.addEventListener("pointerdown", tap);
    return () => {
      window.clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, poke);
      gl.domElement.removeEventListener("pointerdown", tap);
    };
  }, [gl, lanternBeat]);
  const still = reducedMotion();
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const adrift = `${lanterns} ${lanterns === 1 ? "lantern" : "lanterns"} adrift`;
  const line = beat < 0 ? (left ? "Han River ferry" : "Boarding the Han River ferry") : beat === 5 && lanterns ? `${BEAT_LINES[5]} · ${adrift}` : BEAT_LINES[beat];
  return (
    <Html
      onOcclude={screenOverlayNoOcclude}
      fullscreen
      portal={portal}
      zIndexRange={[70, 70]}
      style={{ pointerEvents: "none" }}
      calculatePosition={(_, __, size) => [size.width / 2, size.height / 2]}
    >
      {ride && !hidden && (
        <section aria-label="Han River ferry" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <span role="status" style={SR_ONLY}>
            {line}
          </span>
          {first && beat >= 0 && !lanternBeat && <Caption key={`beat-${beat}`} text={line} />}
          {lanternBeat && <Caption key="lantern-hint" ms={4200} text={coarse ? "Tap to release a lantern" : "Space · release a lantern"} />}
          {lanterns > 0 && beat >= 0 && beat < 5 && <Caption key={`count-${lanterns}`} ms={2000} lift={30} text={adrift} />}
          <button
            type="button"
            onClick={hopOffMasked}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              right: 16,
              bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
              minWidth: 88,
              minHeight: 44,
              padding: "0 16px",
              borderRadius: 22,
              border: "1px solid rgba(255,255,255,.38)",
              background: "rgba(14,20,32,.32)",
              color: "#f6f3ea",
              font: "600 14px var(--font-ui, system-ui, sans-serif)",
              cursor: "pointer",
              pointerEvents: "auto",
              opacity: quiet ? 0.35 : 1,
              transition: "opacity .4s",
            }}
          >
            Hop off
          </button>
        </section>
      )}
      {/* The dip to the haze that masks a hop-off (Esc or the button): its
          opacity transitions move it on (dipWatch catches a missed end). */}
      <div
        ref={(el) => void (dipEl = el)}
        aria-hidden
        data-ferry-dip={dip}
        onTransitionEnd={() => (dip === 1 ? window.setTimeout(dipHeld, still ? 0 : 120) : dip === 2 && useFerryRide.setState({ dip: 0 }))}
        style={{
          position: "fixed",
          inset: 0,
          background: `#${haze.getHexString()}`,
          opacity: dip === 1 ? 1 : 0,
          transition: `opacity ${still ? 150 : dip === 1 ? 220 : 300}ms`,
          pointerEvents: "none",
        }}
      />
    </Html>
  );
}
function releaseLantern() {
  if (!cruise.on) return;
  cruise.release = true;
  if (rider.rail > 0.5) rider.lift = 1.1;
}

const unitPlane = new THREE.PlaneGeometry(1, 1);
// --- Wake, bow wave and the ferry's lights --------------------------------
/** Additive dots on the cloud program: 14 wake puffs in a V astern, two at
 * the bow, and after dark the deck lights, bow lamp and cabin windows. */
const WAKE = 14;
const BOW = 2;
const LIGHTS: readonly (readonly [number, number, number, number])[] = [
  // [x, y, z, size] ferry-local: deck string, bow lamp, cabin windows.
  ...[-2.3, -1.4, -0.5, 0.4].flatMap((z) => [[-0.95, 0.52, z, 0.32] as const, [0.95, 0.52, z, 0.32] as const]),
  [0, 0.95, FERRY_LENGTH / 2 + 0.15, 0.7],
  [-0.88, 0.7, 1.0, 0.75],
  [0.88, 0.7, 1.0, 0.75],
];
const FERRY_GLOWS = WAKE + BOW + LIGHTS.length;
/** Where the ferry was `age` seconds ago (the wake lies along that track:
 * a pure function of the clocks, so a held QA frame has its wake too). */
const past: CruiseState = { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0, s: 0 };
function ferryPast(t: number, age: number) {
  const u = cruise.u - age;
  if (cruise.on && u >= 0) return cruiseAt(cruisePace(u), past, cruise.drift);
  return ferryAt(cruise.on ? cruise.start + u : t - age, past);
}
const camRight = new THREE.Vector3(),
  camUp = new THREE.Vector3(),
  camBack = new THREE.Vector3(),
  glowColor = new THREE.Color(),
  lampColor = new THREE.Color("#ffd9a0");
let ferryGlowMaterial: THREE.MeshBasicMaterial | null = null;
function makeFerryGlow() {
  if (ferryGlowMaterial) return ferryGlowMaterial;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d")!,
    fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.3, "rgba(255,255,255,.6)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  ferryGlowMaterial = Object.assign(cloudLikeMaterial(), { map, opacity: 1, blending: THREE.AdditiveBlending });
  return ferryGlowMaterial;
}
function flatQuad(e: THREE.TypedArray, i: number, x: number, y: number, z: number, heading: number, w: number, l: number) {
  const o = i * 16,
    c = Math.cos(heading),
    sn = Math.sin(heading);
  // Face up: across (w) and along (l) the heading.
  e[o] = c * w;
  e[o + 1] = 0;
  e[o + 2] = -sn * w;
  e[o + 3] = 0;
  e[o + 4] = -sn * l;
  e[o + 5] = 0;
  e[o + 6] = -c * l;
  e[o + 7] = 0;
  e[o + 8] = 0;
  e[o + 9] = 1;
  e[o + 10] = 0;
  e[o + 11] = 0;
  e[o + 12] = x;
  e[o + 13] = y;
  e[o + 14] = z;
  e[o + 15] = 1;
}
function billboard(e: THREE.TypedArray, i: number, x: number, y: number, z: number, w: number) {
  const o = i * 16;
  for (let k = 0; k < 3; k++) {
    e[o + k] = camRight.getComponent(k) * w;
    e[o + 4 + k] = camUp.getComponent(k) * w;
    e[o + 8 + k] = camBack.getComponent(k);
  }
  e[o + 3] = e[o + 7] = e[o + 11] = 0;
  e[o + 12] = x;
  e[o + 13] = y;
  e[o + 14] = z;
  e[o + 15] = 1;
}

// --- The film: one camera rail, the sky's hour, the pace ------------------
const followTarget = { x: 0, y: 0.4, z: 0 };
const modeCamera = new ModeCamera();
const film = {
  shot: { ...HOME_SHOT },
  next: { ...HOME_SHOT },
  dir: new THREE.Vector3(),
  seen: new THREE.Vector3(),
  span: 15,
  adopt: false,
  speed: 0,
  bank: 0,
  horn: 99,
};
const haze = new THREE.Color("#c8d6e0");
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
    mistRef = useRef<THREE.InstancedMesh>(null),
    glowRef = useRef<THREE.InstancedMesh>(null);
  // Same parameters as the sky's cloud billboards: the same program.
  const mist = useMemo(() => (mistMaterial ??= Object.assign(cloudLikeMaterial(), { opacity: 0.86 })), []);
  const ferryGlow = useMemo(makeFerryGlow, []);
  const worldActive = useWorldActive();
  const ride = useGameMode((s) => s.active?.id === "ferry");
  const dip = useFerryRide((s) => s.dip);
  const seen = useGame((s) => s.save.memories.includes(stampMemory("korea.silver-river")));
  const short = useFerryRide((s) => s.short);
  const [prompt, setPrompt] = useState<Prompt>(null);
  // The set mounts when the rider boards and stays until they step off.
  const [Set, setSet] = useState<ComponentType | null>(null);
  const poll = useRef(0);
  useLayoutEffect(() => {
    meshes.box = boxRef.current!;
    meshes.cyl = cylRef.current!;
    const color = new THREE.Color();
    for (const geo of ["box", "cyl"] as const) colors[geo].forEach((c, i) => meshes[geo].setColorAt(i, color.set(c)));
    for (let i = 0; i < MIST.length + BANK.length; i++) mistRef.current!.setColorAt(i, WHITE);
    for (let i = 0; i < FERRY_GLOWS; i++) glowRef.current!.setColorAt(i, WHITE);
    root.identity();
    writeSlots(meshes, staticSlots);
    for (const geo of ["box", "cyl"] as const) {
      meshes[geo].instanceMatrix.needsUpdate = true;
      if (meshes[geo].instanceColor) meshes[geo].instanceColor!.needsUpdate = true;
    }
  }, []);
  useFrame(({ clock: c, camera, size, scene }, delta) => {
    if (!worldActive || !boxRef.current || !cylRef.current || !mistRef.current || !glowRef.current) return;
    const t = c.elapsedTime,
      dt = Math.min(delta, 0.5);
    clock.now = t;
    const fog = scene.fog as THREE.Fog | null;
    if (fog) haze.copy(fog.color);
    const night = sampleDaylight(daylightClock.hour).night;
    const still = reducedMotion();
    // The mist faces the camera and takes the haze's colour, sunlit by day.
    film.bank += ((cruise.on ? 1 : 0) - film.bank) * (1 - Math.exp(-dt * 0.8));
    {
      const e = mistRef.current.instanceMatrix.array,
        m = camera.matrixWorld.elements;
      for (let i = 0; i < MIST.length + BANK.length; i++) {
        const puff = i < MIST.length ? MIST[i] : BANK[i - MIST.length],
          w = puff[3] * (i < MIST.length ? 1 : film.bank),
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
      if (fog) mist.color.copy(fog.color).lerp(WHITE, 0.6 - 0.42 * night);
    }
    // Ferry (and a rider on its aft deck): on its timetable, or out on the
    // Silver River when a rider stayed aboard past the east end.
    ferryAt(t, ferryNow);
    const second = ((t % FERRY_CYCLE) + FERRY_CYCLE) % FERRY_CYCLE;
    const state = useFerryRide.getState();
    if (ride && !cruise.on && cruise.hold < 0 && !cruise.home) {
      if (!state.short && cruise.ready && second >= 10 && second < CRUISE_LEAVE) cruise.armed = true;
      if (cruise.armed && second >= CRUISE_LEAVE && second < CRUISE_LEAVE + 20) {
        cruise.on = true;
        cruise.start = t - (second - CRUISE_LEAVE);
      } else if (second >= CRUISE_LEAVE) cruise.armed = false;
    }
    let pose: FerryState = ferryNow,
      bank = 0,
      filmTime = -2;
    if (cruise.on) {
      if (cruise.hold >= 0) cruise.start = t - cruise.hold;
      cruise.u = t - cruise.start;
      if (cruise.u >= CRUISE_SECONDS || !ride) {
        cruise.home = ride && cruise.u >= CRUISE_SECONDS;
        endCruise();
      } else {
        cruise.steer = Math.max(-1, Math.min(1, cruise.steer));
        const input =
          cruise.steer ||
          touch.x ||
          (down(KEYMAP.right) || down(KEYMAP.lookRight) ? 1 : 0) - (down(KEYMAP.left) || down(KEYMAP.lookLeft) ? 1 : 0);
        cruise.drift += (input * CRUISE_DRIFT - cruise.drift) * (1 - Math.exp(-dt * 1.6));
        const before = cruiseNow.heading;
        pose = cruiseAt(cruisePace(cruise.u), cruiseNow, cruise.drift);
        cruise.s = cruiseNow.s;
        filmTime = cruise.s;
        // Lean into the turns a little.
        const turn = Math.atan2(Math.sin(pose.heading - before), Math.cos(pose.heading - before));
        bank = Math.max(-0.07, Math.min(0.07, (turn / Math.max(dt, 1e-3)) * -0.35)) * driftShare(cruise.s);
        const beat = beatAt(cruise.s);
        if (state.cruise !== beat) {
          useFerryRide.setState({ cruise: beat });
          if (beat === 5) cue("travel-arrive");
          // The lanterns: up from the bench to the rail on the camera's side.
          if (beat === 3 && ride) riderTo([RAIL_SPOTS[rider.side]], false, (rider.side * Math.PI) / 2);
          else if (beat === 4 && ride && !rider.sit) riderTo([FRONT_SPOT], true);
        }
        // The real fountain is running as the ferry comes home.
        if (cruise.u > CRUISE_SECONDS - 3) startFountainShow(t);
      }
    }
    if (ride && !cruise.on && !state.short) {
      if (cruise.home) filmTime = 1;
      else if (cruise.armed) filmTime = second < 10 ? -1 : -1 + (second - 10) / (CRUISE_LEAVE - 10);
    }
    // The sky: from the boarding hour to golden at the gate, blue at the
    // lip, night out there, held to the pier; then eased back (handBack).
    if (filmTime > -2) {
      daylightClock.heldBy = HELD;
      daylightClock.hour = filmHour(filmTime, cruise.hourFrom);
      handBack.on = false;
    } else if (handBack.on) {
      if (daylightClock.heldBy !== HELD) handBack.on = false;
      else {
        handBack.t += dt;
        daylightClock.hour = handBackHour(handBack.t, handBack.night, handBack.real);
        if (handBack.t >= HAND_BACK) releaseClock();
      }
    }
    cruise.x = pose.x;
    cruise.z = pose.z;
    cruise.heading = pose.heading;
    // Speed (m/s) drives the hull's pitch and heave, the wake and the engine.
    ferryPast(t, 0.25);
    film.speed = Math.hypot(pose.x - past.x, pose.z - past.z) / 0.25;
    const go = Math.min(1, film.speed / 3.5);
    const heave = Math.sin(t * 1.3) * 0.03 + (still ? 0 : Math.sin(t * 2.3) * 0.02 * go);
    const pitch = still ? 0 : -(0.006 * Math.sin(t * 0.83) + 0.008 * go);
    const sway = Math.sin(t * 0.9) * 0.012 + bank;
    setRoot(pose.x, heave, pose.z, pose.heading, sway, pitch);
    writeSlots(meshes, ferrySlots);
    // The gangway is down while the ferry is alongside; the horn two
    // seconds before it casts off, with a rider aboard.
    const docked = ferryNow.boardingLeft > 0 && !cruise.on;
    if (ride && docked && ferryNow.boardingLeft < 2 && film.horn > 2) sound("whistle", { gain: 0.4 });
    film.horn = docked ? ferryNow.boardingLeft : 99;
    if (!docked) root.makeScale(0, 0, 0);
    writeSlots(meshes, gangwaySlots);
    // The bridge lifts for a ferry bound for the gate, and for its return.
    const lifted = (cruise.armed || cruise.on) && pose.x > 44 && pose.x < 96 ? 1 : 0;
    cruise.lift += (lifted - cruise.lift) * (1 - Math.exp(-dt * 1.1));
    const angle = cruise.lift * cruise.lift * (3 - 2 * cruise.lift) * 1.27;
    setLeaf(MOUTH.z0 - 0.03, 0, angle);
    writeSlots(meshes, leafSlots[0]);
    setLeaf(MOUTH.z1 + 0.03, Math.PI, angle);
    writeSlots(meshes, leafSlots[1]);
    // Wake and lights.
    {
      const g = glowRef.current,
        e = g.instanceMatrix.array,
        ce = g.instanceColor!.array;
      const sn = Math.sin(pose.heading),
        cs = Math.cos(pose.heading);
      const y = RIVER_Y + 0.03,
        foam = 0.28 * Math.min(1, film.speed / 1.2) * (1 - 0.35 * night);
      for (let j = 0; j < WAKE / 2; j++) {
        const age = 0.4 + j * 0.45;
        ferryPast(t, age);
        const ph = past.heading,
          px = past.x - Math.sin(ph) * 3.1,
          pz = past.z - Math.cos(ph) * 3.1;
        const spread = 0.55 + age * 0.7 * go,
          fade = foam * Math.min(1, (age - 0.3) / 0.5) * (1 - age / 3.6) * (0.85 + 0.15 * Math.sin(t * 3 + j)),
          sizeW = 0.9 + age * 0.55;
        for (let side = 0; side < 2; side++) {
          const k = j * 2 + side,
            sgn = side ? 1 : -1;
          flatQuad(e, k, px - Math.cos(ph) * sgn * spread, y, pz + Math.sin(ph) * sgn * spread, ph + sgn * 0.5, sizeW, sizeW * 1.7);
          glowColor.setScalar(Math.max(0, fade));
          glowColor.toArray(ce, k * 3);
        }
      }
      for (let b = 0; b < BOW; b++) {
        const sgn = b ? 1 : -1;
        flatQuad(e, WAKE + b, pose.x + sn * 2.9 - cs * sgn * 0.62, y, pose.z + cs * 2.9 + sn * sgn * 0.62, pose.heading + sgn * 0.7, 0.8, 1.6);
        glowColor.setScalar(foam * 0.8);
        glowColor.toArray(ce, (WAKE + b) * 3);
      }
      camera.updateMatrixWorld();
      camRight.setFromMatrixColumn(camera.matrixWorld, 0);
      camUp.setFromMatrixColumn(camera.matrixWorld, 1);
      camBack.setFromMatrixColumn(camera.matrixWorld, 2);
      const lit = Math.max(0, (night - 0.25) / 0.75);
      for (let i = 0; i < LIGHTS.length; i++) {
        const [lx, ly, lz, size] = LIGHTS[i];
        billboard(e, WAKE + BOW + i, pose.x + lx * cs + lz * sn, ly + heave, pose.z - lx * sn + lz * cs, size * (lit > 0 ? 1 : 0));
        glowColor.copy(lampColor).multiplyScalar(lit * (i < 8 ? 0.8 : 1));
        glowColor.toArray(ce, (WAKE + BOW + i) * 3);
      }
      g.instanceMatrix.needsUpdate = true;
      g.instanceColor!.needsUpdate = true;
    }
    if (ride) {
      riderStep(dt, pose);
      rider.heave = heave;
      rider.roll = sway;
      runtime.x = rider.x;
      runtime.z = rider.z;
      runtime.heading = rider.heading;
      // One camera rail for the whole trip; reduced motion keeps one chase.
      const sh = film.shot;
      if (cruise.on) (still ? steadyShot : cruiseShot)(cruise.s, sh);
      else Object.assign(sh, HOME_SHOT);
      if (!cruise.on && cruise.armed && second >= 10) mixShot(sh, (still ? steadyShot : cruiseShot)(0, film.next), smooth01((second - 10) / 16));
      if (film.adopt) {
        modeCamera.adopt(camera, size.width, size.height, 2.5);
        film.adopt = false;
      }
      modeCamera.set(shotDirection(sh, film.dir), sh.span, sh.lift, dt);
      followTarget.x = rider.x;
      followTarget.z = rider.z;
      followTarget.y = 0.4 + sh.raise;
      modeCamera.frame(camera, size.width, size.height, followTarget, modeCamera.visible, cruise.hold >= 0 ? 1e3 : dt, modeCamera.lift);
      camera.getWorldDirection(film.seen).negate();
      film.span = modeCamera.visible;
      // Back alongside after the trip: step off.
      if (!cruise.on && rider.done === null && rider.route.length === 0) {
        if (!state.left && ferryNow.boardingLeft === 0) useFerryRide.setState({ left: true });
        else if (state.left && ferryNow.boardingLeft > 0) stepOff();
      }
      // (Not after this frame's step-off: that let the bed back up.)
      if (riding()) duckVillage(filmTime > -2 ? villageDuck(filmTime) : -3);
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
    meshes.box.instanceMatrix.needsUpdate = true;
    meshes.cyl.instanceMatrix.needsUpdate = true;
    // Prompts: a few times a second.
    poll.current += delta;
    if (poll.current < 0.15) return;
    poll.current = 0;
    // Walking the deck from bank to bank after dark is the Night Bridge stamp.
    const onDeck = Math.abs(runtime.x - KOREA_BRIDGE.x) < KOREA_BRIDGE.half && runtime.z > 21.5 && runtime.z < 44.5;
    if (!onDeck || ride || night < SHOW_DUSK) crossed = 0;
    else {
      crossed |= runtime.z < 25 ? 1 : runtime.z > 41 ? 2 : 0;
      if (crossed === 3) useGame.getState().earnStamp("korea.bridge");
    }
    let next: Prompt = null;
    if (freeHere() && !useGame.getState().near) {
      if (nearFerry(runtime.x, runtime.z)) next = { kind: "ferry", ready: readyToBoard(ferryNow), wait: Math.ceil(ferryNow.backIn) };
      else if (near(SHOW_SPOT, 3)) next = { kind: "show", running: Math.ceil(showLeft(t, night)) };
      else {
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
      let live = true;
      void loadSilverRiver().then((component) => live && setSet(() => component));
      // Escape hops off under the dip, like the button.
      const unclaim = claimEscape("ferry", () => void hopOffMasked());
      return () => {
        live = false;
        unclaim();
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
        cruise.home = false;
        clearPose();
        duckVillage(0, 0.4);
        if (!handBack.on) releaseClock();
        useFerryRide.setState({ riding: false, left: false });
      }),
    [],
  );
  useEffect(
    () => () => {
      hopOff();
      releaseClock();
    },
    [],
  );
  // Space (or the use key) releases a lantern out on the Silver River.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(is("act", e.key) || is("interact", e.key)) || e.repeat || !cruise.on || (e.target instanceof Element && e.target.closest("button"))) return;
      releaseLantern();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // Decided by where the player stands, not by the polled prompt: the
  // prompt can be a frame stale.
  const act = () => {
    if (nearFerry(runtime.x, runtime.z)) return board();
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
      const onPier = nearFerry(runtime.x, runtime.z),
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
        ? "Board the ferry"
        : prompt.wait
          ? `Ferry back in ${prompt.wait}s`
          : "Ferry casting off"
      : prompt?.kind === "show"
        ? prompt.running
          ? `Fountain show · ${prompt.running}s`
          : "Start the fountain show"
        : prompt?.kind === "subway"
          ? "Go down · 지하철 5"
          : "";
  const enabled = prompt?.kind === "ferry" ? prompt.ready : prompt?.kind === "show" ? !prompt.running : prompt?.kind === "subway";
  const at = prompt?.kind === "ferry" ? FERRY_BOARD : prompt?.kind === "subway" ? prompt.at : SHOW_SPOT;
  const shown = prompt && !ride && inHub;
  return (
    <group name="han-river-life">
      <instancedMesh ref={boxRef} args={[boxGeometry, material, counts.box]} frustumCulled={false} receiveShadow dispose={null} />
      <instancedMesh ref={cylRef} args={[cylGeometry, material, counts.cyl]} frustumCulled={false} receiveShadow dispose={null} />
      <mesh name="han-river-out" geometry={riverOut} material={riverOutMaterials} frustumCulled={false} receiveShadow dispose={null} />
      <instancedMesh ref={mistRef} args={[mistGeometry, mist, MIST.length + BANK.length]} frustumCulled={false} renderOrder={1} dispose={null} />
      <instancedMesh ref={glowRef} args={[unitPlane, ferryGlow, FERRY_GLOWS]} frustumCulled={false} renderOrder={2} dispose={null} />
      {Set && <Set />}
      {(ride || dip > 0) && <FerryHud />}
      {shown && (
        <Html position={[at[0], 2.2, at[1]]} center zIndexRange={[19, 0]}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
            {prompt?.kind === "ferry" && seen && (
              <button
                type="button"
                className="side-quest-action"
                aria-pressed={short}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => useFerryRide.setState({ short: !short })}
              >
                {short ? "Full cruise" : "Short loop"}
              </button>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
