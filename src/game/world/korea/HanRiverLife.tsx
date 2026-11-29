import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { create } from "zustand";
import { runtime, useGame } from "../../core/store";
import { endGameMode, startGameMode, useGameMode } from "../../core/gameMode";
import { sound } from "../../core/sound";
import { daylightClock } from "../../core/timeOfDay";
import { sampleDaylight } from "../../core/daylight";
import {
  CYCLE_LOOPS,
  CYCLISTS,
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
import { screenOverlayNoOcclude } from "../screenOverlay";
import { ModeCamera } from "./modeCamera";
import { exposeQa } from "../../../stage/qa";
import "./workout.css";
import { is } from "../../core/keymap";
import { KeyHint } from "../../ui/KeyHint";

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

// --- Moving pieces (local: +z forward) -----------------------------------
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
const swanSlots = SWANS.map((s) => swan(s.color).map(slot));
const bikeSlots = CYCLISTS.map((c) => bike(c.jersey, c.helmet).map(slot));
const legSlots = CYCLISTS.map((c) =>
  Array.from({ length: LEG_PARTS }, (_, k) => slot(box([0, 0, 0], [1, 1, 1], k % 2 ? "#22252b" : c.jersey))),
);

const boxGeometry = new THREE.BoxGeometry();
const cylGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
// Same recipe as the scenery parts: shares their compiled program.
const material = sculptedMaterial({ roughness: 0.88 });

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
export const useFerryRide = create<{ riding: boolean; left: boolean }>(() => ({ riding: false, left: false }));
const riding = () => useGameMode.getState().active?.id === "ferry";
const clock = { now: 0 };
exposeQa({ ferry: () => ferryAt(clock.now, { x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 }) });
function board() {
  ferryAt(clock.now, ferryNow);
  if (!canBoard(ferryNow) || !startGameMode("ferry")) return;
  useFerryRide.setState({ riding: true, left: false });
  if (useGame.getState().earnStamp("korea.ferry")) useGame.getState().persist();
  sound("whistle", { gain: 0.4 });
}
function hopOff() {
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

type Prompt = { kind: "ferry"; ready: boolean; wait: number } | { kind: "show"; running: number } | null;
/** On the bridge deck, west of the lookout villager's spot. */
const SHOW_SPOT = [10, 34] as const;
const near = (p: readonly [number, number], r: number) => Math.hypot(runtime.x - p[0], runtime.z - p[1]) < r;

function FerryHud() {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  if (hidden) return null;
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
            <strong>Han River ferry</strong>
            <span>A loop of the river and back to the pier</span>
          </div>
          <button className="workout-close" onClick={hopOff}>
            Hop off
          </button>
        </header>
      </section>
    </Html>
  );
}

const followTarget = { x: 0, y: 0.4, z: 0 };
const modeCamera = new ModeCamera();

export function HanRiverLife() {
  const boxRef = useRef<THREE.InstancedMesh>(null),
    cylRef = useRef<THREE.InstancedMesh>(null);
  const worldActive = useWorldActive();
  const ride = useGameMode((s) => s.active?.id === "ferry");
  const [prompt, setPrompt] = useState<Prompt>(null);
  const poll = useRef(0);
  useLayoutEffect(() => {
    meshes.box = boxRef.current!;
    meshes.cyl = cylRef.current!;
    const color = new THREE.Color();
    for (const geo of ["box", "cyl"] as const) colors[geo].forEach((c, i) => meshes[geo].setColorAt(i, color.set(c)));
    root.identity();
    writeSlots(meshes, staticSlots);
    for (const geo of ["box", "cyl"] as const) {
      meshes[geo].instanceMatrix.needsUpdate = true;
      if (meshes[geo].instanceColor) meshes[geo].instanceColor!.needsUpdate = true;
    }
  }, []);
  useFrame(({ clock: c, camera, size }, delta) => {
    if (!worldActive || !boxRef.current || !cylRef.current) return;
    const t = c.elapsedTime;
    clock.now = t;
    // Ferry (and a rider on its aft deck).
    ferryAt(t, ferryNow);
    const sway = Math.sin(t * 0.9) * 0.012;
    setRoot(ferryNow.x, Math.sin(t * 1.3) * 0.03, ferryNow.z, ferryNow.heading, sway);
    writeSlots(meshes, ferrySlots);
    if (ride) {
      const sin = Math.sin(ferryNow.heading),
        cos = Math.cos(ferryNow.heading);
      runtime.x = ferryNow.x + sin * FERRY_RIDER_Z;
      runtime.z = ferryNow.z + cos * FERRY_RIDER_Z;
      runtime.heading = ferryNow.heading + Math.PI / 2;
      followTarget.x = ferryNow.x;
      followTarget.z = ferryNow.z;
      modeCamera.frame(camera, size.width, size.height, followTarget, 15, Math.min(delta, 0.5), 1.5);
      // Back at the pier after the loop: step off.
      const state = useFerryRide.getState();
      if (!state.left && ferryNow.boardingLeft === 0) useFerryRide.setState({ left: true });
      else if (state.left && ferryNow.boardingLeft > 0) {
        sound("chime", { gain: 0.4 });
        hopOff();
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
    let next: Prompt = null;
    if (freeHere() && !useGame.getState().near) {
      if (near(FERRY_BOARD, 2.2)) next = { kind: "ferry", ready: canBoard(ferryNow), wait: Math.ceil(ferryNow.backIn) };
      else if (near(SHOW_SPOT, 3)) {
        const night = sampleDaylight(daylightClock.hour).night;
        next = { kind: "show", running: Math.ceil(showLeft(t, night)) };
      }
    }
    setPrompt((old) =>
      old?.kind === next?.kind &&
      (old === null ||
        (old.kind === "ferry" && next?.kind === "ferry" && old.ready === next.ready && old.wait === next.wait) ||
        (old.kind === "show" && next?.kind === "show" && old.running === next.running))
        ? old
        : next,
    );
  });
  useEffect(() => {
    if (ride) modeCamera.reset();
  }, [ride]);
  // Any way the ride ends clears its state.
  useEffect(
    () =>
      useGameMode.subscribe((s) => {
        if (s.active?.id !== "ferry" && useFerryRide.getState().riding)
          useFerryRide.setState({ riding: false, left: false });
      }),
    [],
  );
  useEffect(() => () => hopOff(), []);
  // Decided by where the player stands, not by the polled prompt: the
  // prompt can be a frame stale.
  const act = () => {
    if (near(FERRY_BOARD, 2.2)) return board();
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
      if (!onPier && !onBridge) return;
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
        : "";
  const enabled = prompt?.kind === "ferry" ? prompt.ready : prompt?.kind === "show" ? !prompt.running : false;
  const at = prompt?.kind === "ferry" ? FERRY_BOARD : SHOW_SPOT;
  return (
    <group name="han-river-life">
      <instancedMesh ref={boxRef} args={[boxGeometry, material, counts.box]} frustumCulled={false} receiveShadow dispose={null} />
      <instancedMesh ref={cylRef} args={[cylGeometry, material, counts.cyl]} frustumCulled={false} receiveShadow dispose={null} />
      {ride && <FerryHud />}
      {prompt && !ride && (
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
