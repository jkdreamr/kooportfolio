import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { create } from "zustand";
import { runtime, useGame } from "../../core/store";
import { endGameMode, startGameMode, useGameMode } from "../../core/gameMode";
import { sound } from "../../core/sound";
import {
  EXERCISES,
  STAMP_REPS,
  doRep,
  exercise,
  repLift,
  startSet,
  workoutStationAt,
  PARK_MACHINES,
  YARD_BENCH,
  YARD_SIGN,
  YARD_TREE,
  type Exercise,
  type ExerciseId,
  type WorkoutSet,
} from "../../core/workout";
import type { Pose } from "../character/locomotion";
import { playerPose } from "../character/playerPose";
import { frame, reachArm, solveBody, toWorld } from "../character/exercisePose";
import { restPose } from "../character/skeleton";
import { screenOverlayNoOcclude } from "../screenOverlay";
import { ModeCamera } from "./modeCamera";
import { beam, WorldSceneryParts, type SceneryPart } from "../WorldSceneryParts";
import { NaturalTrees, type TreePlacement } from "../TreeArt";
import * as THREE from "three";
import { exposeQa } from "../../../stage/qa";
import "./workout.css";
import { is } from "../../core/keymap";
import { KeyHint } from "../../ui/KeyHint";

export const useWorkout = create<{
  set: WorkoutSet | null;
  /** When the current mode began (pose blend-in). */
  since: number;
}>(() => ({ set: null, since: 0 }));

/** QA builds: pin the rep height for stills (slow software renderers). */
const workoutQa = { lift: null as number | null };
exposeQa({ workout: useWorkout, workoutQa });
const workoutActive = () => useGameMode.getState().active?.id === "workout";

function begin(id: ExerciseId) {
  if (!workoutActive() && !startGameMode("workout")) return;
  const e = exercise(id),
    now = performance.now();
  const moved = runtime.x !== e.spot[0] || runtime.z !== e.spot[1];
  runtime.x = e.spot[0];
  runtime.z = e.spot[1];
  runtime.heading = e.heading;
  useWorkout.setState({
    set: startSet(id),
    since: moved || !useWorkout.getState().set ? now : useWorkout.getState().since,
  });
  playerPose.override = workoutPose;
}

function stop() {
  playerPose.override = null;
  useWorkout.setState({ set: null });
  if (workoutActive()) endGameMode();
}

/** One press, one rep: as many as you like. */
function rep() {
  const { set } = useWorkout.getState();
  if (!set || !workoutActive()) return;
  const next = doRep(set, performance.now());
  if (next === set) return;
  useWorkout.setState({ set: next });
  sound("score", { gain: 0.3 });
  if (next.reps === STAMP_REPS) useGame.getState().earnStamp("korea.workout");
}

/** Walking keys leave the station (walk off to stop). */
const WALK_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

// --- Poses (character units: hip at 0.8, the player drawn at 0.65) ---------
const SCALE = 0.65,
  BASE_Y = 0.18,
  UPPER = 0.27,
  FORE = 0.245;
const units = (worldY: number) => (worldY - BASE_Y) / SCALE;
const MAT = units(0.3);
/** Hands onto a bar (station-local x either side, world height y): solved
 * against the body as posed so far (exercisePose), then eased in. */
const reachPose = restPose(),
  grip = new THREE.Vector3();
function gripBar(p: Pose, id: ExerciseId, x: number, y: number, z = 0) {
  const e = exercise(id);
  frame.x = e.spot[0];
  frame.z = e.spot[1];
  frame.heading = e.heading;
  Object.assign(reachPose, p);
  solveBody(reachPose);
  reachArm(reachPose, 1, toWorld(x, y, z, grip));
  reachArm(reachPose, -1, toWorld(-x, y, z, grip));
  for (const key of ["armL", "armR", "spreadL", "spreadR", "elbowL", "elbowR"] as const) put(p, key, reachPose[key]);
}
/** Two-bone arm reach: [upper-arm offset from the target line, elbow bend]. */
const ik = { alpha: 0, elbow: 0 };
function reach(distance: number) {
  const d = Math.min(UPPER + FORE - 1e-3, Math.max(0.05, distance));
  const cosElbow = (UPPER * UPPER + FORE * FORE - d * d) / (2 * UPPER * FORE);
  ik.elbow = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosElbow)));
  const cosAlpha = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d);
  ik.alpha = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));
}
type Num = { [K in keyof Pose]-?: Pose[K] extends number ? K : never }[keyof Pose];
let blend = 1;
function put(p: Pose, key: Num, value: number) {
  p[key] += (value - p[key]) * blend;
}
function arms(p: Pose, arm: number, elbow: number, spread: number) {
  put(p, "armL", arm);
  put(p, "armR", arm);
  put(p, "elbowL", elbow);
  put(p, "elbowR", elbow);
  put(p, "spreadL", spread);
  put(p, "spreadR", spread);
}
function legs(p: Pose, hip: number, knee: number, ankle: number) {
  put(p, "hipL", hip);
  put(p, "hipR", hip);
  put(p, "kneeL", knee);
  put(p, "kneeR", knee);
  put(p, "ankleL", ankle);
  put(p, "ankleR", ankle);
}

const STILL = ["sway", "bank", "hipRoll", "hipYaw", "chestYaw", "chestRoll", "headYaw", "headRoll", "walk"] as const;
/** The player's pose for the running set (runs inside the Character). */
export function workoutPose(p: Pose) {
  const { set, since } = useWorkout.getState();
  if (!set) return;
  const now = performance.now();
  const t = Math.min(1, (now - since) / 450);
  blend = t * t * (3 - 2 * t);
  const lift = workoutQa.lift ?? repLift(set, now);
  for (const key of STILL) put(p, key, 0);
  // A slow breath in the rests, quicker under effort.
  const breathe = Math.sin(now / (lift > 0 ? 160 : 420)) * 0.012;
  put(p, "breath", 1 + breathe);
  if (set.id === "pullup") {
    put(p, "bob", 0.37 + (0.72 - 0.37) * lift);
    put(p, "lean", 0.04);
    put(p, "chestPitch", -0.12 * lift);
    put(p, "headPitch", -0.22 * lift);
    gripBar(p, set.id, 0.2, 1.6);
    legs(p, 0.25 + 0.15 * lift, 0.55 + 0.25 * lift, 0.35);
  } else if (set.id === "dip") {
    put(p, "bob", 0.48 - (0.48 - 0.245) * lift);
    put(p, "lean", 0.08 + 0.22 * lift);
    put(p, "chestPitch", 0.05 * lift);
    put(p, "headPitch", 0.05);
    gripBar(p, set.id, 0.19, 0.945);
    legs(p, 0.3, 1.25, 0.3);
  } else if (set.id === "pushup") {
    // Toes fixed on the mat; the body pivots down about them.
    const shoulder = MAT + 0.58 - 0.27 * lift;
    const c = (shoulder - MAT - 0.06) / 1.175;
    const lean = Math.acos(Math.max(0, Math.min(1, c)));
    put(p, "bob", MAT + 0.06 + 0.72 * c - 0.8);
    put(p, "lean", lean);
    put(p, "chestPitch", 0);
    put(p, "headPitch", -0.35);
    reach(shoulder - MAT - 0.03);
    arms(p, lean - ik.alpha, ik.elbow, 0.22);
    legs(p, 0, 0, 0.5);
  } else if (set.id === "twist") {
    // Waist twister: up on the turntable, hands on the handle bar, the hips
    // swinging one way and back each rep while the shoulders stay square.
    const swing = (set.reps % 2 ? 1 : -1) * lift;
    put(p, "bob", 0.16);
    put(p, "lean", 0.06);
    put(p, "hipYaw", 0.75 * swing);
    put(p, "chestYaw", -0.55 * swing);
    put(p, "headPitch", 0.05);
    gripBar(p, set.id, 0.18, 1.12, 0.36);
    legs(p, 0.05, 0.12, 0.05);
  } else if (set.id === "walker") {
    // Air walker: on the footplates, hands on the side rails, the legs
    // striding through the air, swapping each rep.
    const stride = (set.reps % 2 ? 1 : -1) * (lift * 2 - 1) * 0.55;
    put(p, "bob", 0.3);
    put(p, "lean", 0.04);
    put(p, "headPitch", 0);
    gripBar(p, set.id, 0.3, 1.18, 0.05);
    put(p, "hipL", stride);
    put(p, "hipR", -stride);
    put(p, "kneeL", 0.12 + Math.max(0, -stride) * 0.4);
    put(p, "kneeR", 0.12 + Math.max(0, stride) * 0.4);
    put(p, "ankleL", 0.1);
    put(p, "ankleR", 0.1);
  } else {
    // Sit-up: hips on the mat, knees up, feet under the bar.
    const back = 1.45 - 1.0 * lift;
    put(p, "bob", MAT + 0.12 - 0.8);
    put(p, "lean", -back);
    put(p, "chestPitch", 0.12 * lift);
    put(p, "headPitch", 0.3);
    arms(p, 2.75, 2.05, 0.55);
    legs(p, 2.2 - back, 1.9, 0);
  }
}

// --- Apparatus (sized to the 0.65-scale player; collision: WORKOUT_SOLIDS) -
const apparatus: SceneryPart[] = [];
{
  const v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const rod = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, width: number, c: string) =>
    beam(apparatus, v.set(...a), w.set(...b), width, c);
  const block = (p: THREE.Vector3Tuple, s: THREE.Vector3Tuple, c: string) =>
    apparatus.push({ p, s, c, shape: "block" });
  for (const { id, spot } of EXERCISES) {
    const [x, z] = spot;
    if (id === "pullup") {
      for (const dx of [-0.6, 0.6]) {
        rod([x + dx, 0.22, z], [x + dx, 1.66, z], 0.07, "#516b64");
        block([x + dx, 0.29, z], [0.26, 0.05, 0.26], "#b8b9a6");
      }
      rod([x - 0.66, 1.6, z], [x + 0.66, 1.6, z], 0.045, "#c9cfbf");
    } else if (id === "dip") {
      for (const dx of [-0.19, 0.19]) {
        for (const dz of [-0.34, 0.34]) rod([x + dx * 1.15, 0.22, z + dz], [x + dx, 0.95, z + dz], 0.05, "#516b64");
        rod([x + dx, 0.95, z - 0.5], [x + dx, 0.95, z + 0.5], 0.045, "#c9cfbf");
      }
    } else if (id === "twist") {
      // A yellow turntable with a handle post in front of it.
      block([x, 0.27, z], [1.3, 0.025, 1.3], "#b0483d");
      apparatus.push({ p: [x, 0.33, z], s: [0.62, 0.1, 0.62], c: "#e2b23a", shape: "column" });
      apparatus.push({ p: [x, 0.39, z], s: [0.5, 0.02, 0.5], c: "#3c4a52", shape: "column" });
      rod([x, 0.22, z + 0.5], [x, 1.1, z + 0.5], 0.09, "#2f68b0");
      rod([x - 0.24, 1.08, z + 0.42], [x + 0.24, 1.08, z + 0.42], 0.045, "#e2b23a");
      apparatus.push({ p: [x, 1.18, z + 0.5], s: [0.13, 0.06, 0.13], c: "#e2b23a", shape: "column" });
    } else if (id === "walker") {
      // A green A-frame with two pendulum swings and side rails.
      block([x, 0.27, z], [1.8, 0.025, 1.3], "#3f7a52");
      for (const dx of [-0.62, 0.62]) {
        rod([x + dx, 0.22, z - 0.32], [x + dx * 0.9, 1.55, z], 0.08, "#3f8a5a");
        rod([x + dx, 0.22, z + 0.32], [x + dx * 0.9, 1.55, z], 0.08, "#3f8a5a");
        rod([x + dx * 0.9, 1.18, z - 0.25], [x + dx * 0.9, 1.18, z + 0.25], 0.04, "#e2b23a");
      }
      rod([x - 0.6, 1.55, z], [x + 0.6, 1.55, z], 0.08, "#3f8a5a");
      for (const dx of [-0.16, 0.16]) {
        rod([x + dx, 1.52, z], [x + dx, 0.48, z], 0.035, "#c9cfbf");
        block([x + dx, 0.45, z + 0.03], [0.2, 0.04, 0.34], "#e2b23a");
      }
    } else {
      const situp = id === "situp";
      block([x, 0.285, z - (situp ? 0.15 : 0.05)], [0.62, 0.03, 1.5], situp ? "#4f7f8c" : "#8c5a4f");
      if (situp) {
        rod([x - 0.24, 0.4, z + 0.32], [x + 0.24, 0.4, z + 0.32], 0.05, "#c9cfbf");
        for (const dx of [-0.24, 0.24]) block([x + dx, 0.34, z + 0.32], [0.06, 0.12, 0.06], "#516b64");
      }
    }
  }
}

// --- The park machines (scenery) and the yard's furniture ------------------
// Korean park gyms: primary-coloured steel on rubber safety tiles.
const yardTrees: TreePlacement[] = [{ p: [YARD_TREE[0], 0.22, YARD_TREE[1]], size: 1.05, variant: 1 }];
{
  const v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const rod = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, width: number, c: string) =>
    beam(apparatus, v.set(...a), w.set(...b), width, c);
  const block = (p: THREE.Vector3Tuple, s: THREE.Vector3Tuple, c: string, shape: SceneryPart["shape"] = "block") =>
    apparatus.push({ p, s, c, shape });
  const M = PARK_MACHINES;
  // Shoulder wheel: a blue post, a yellow wheel each side with handles.
  {
    const [x, z] = M.shoulder;
    block([x, 0.27, z], [1.6, 0.025, 1.3], "#b0483d");
    rod([x, 0.22, z], [x, 1.75, z], 0.12, "#2f68b0");
    for (const s of [-1, 1]) {
      apparatus.push({ p: [x + s * 0.16, 1.45, z], s: [0.62, 0.62, 0.05], c: "#e2b23a", shape: "ring", r: [0, Math.PI / 2, 0] });
      rod([x + s * 0.16, 1.45, z], [x + s * 0.3, 1.66, z + 0.2], 0.03, "#c9cfbf");
      block([x + s * 0.32, 1.67, z + 0.22], [0.06, 0.12, 0.06], "#c8463a");
    }
    block([x, 1.8, z], [0.18, 0.1, 0.18], "#e2b23a", "column");
  }
  // Leg press: a seat with a backrest and a footplate on a lever.
  {
    const [x, z] = M.legPress;
    block([x, 0.27, z], [1.3, 0.025, 1.6], "#3f7a52");
    rod([x, 0.22, z + 0.35], [x, 0.55, z + 0.35], 0.1, "#c8463a");
    block([x, 0.6, z + 0.3], [0.5, 0.08, 0.45], "#e2b23a");
    block([x, 0.95, z + 0.55], [0.5, 0.6, 0.07], "#e2b23a");
    rod([x, 0.22, z - 0.3], [x, 0.7, z - 0.45], 0.08, "#c8463a");
    block([x, 0.62, z - 0.5], [0.45, 0.35, 0.05], "#2f68b0");
    for (const s of [-1, 1]) rod([x + s * 0.3, 0.6, z + 0.15], [x + s * 0.3, 0.85, z + 0.1], 0.035, "#c9cfbf");
  }
  // Back stretcher: a curved blue bench to lie back over.
  {
    const [x, z] = M.backStretch;
    block([x, 0.27, z], [1.3, 0.025, 1.9], "#b0483d");
    for (let k = 0; k < 7; k++) {
      const a = (k / 6 - 0.5) * 2.2;
      block([x, 0.5 + Math.cos(a) * 0.38, z + Math.sin(a) * 0.68], [0.55, 0.07, 0.24], "#2f68b0");
    }
    for (const dz of [-0.55, 0.55]) rod([x, 0.22, z + dz], [x, 0.7, z + dz * 0.8], 0.08, "#e2b23a");
    for (const s of [-1, 1]) rod([x + s * 0.3, 0.9, z - 0.15], [x + s * 0.3, 0.9, z + 0.15], 0.035, "#c9cfbf");
  }
  // Hula disc: a standing turntable with a hoop handle.
  {
    const [x, z] = M.hula;
    block([x, 0.27, z], [1.3, 0.025, 1.3], "#3f7a52");
    apparatus.push({ p: [x - 0.35, 0.31, z], s: [0.55, 0.08, 0.55], c: "#c8463a", shape: "column" });
    rod([x + 0.12, 0.22, z], [x + 0.12, 1.15, z], 0.09, "#e2b23a");
    apparatus.push({ p: [x + 0.12, 1.15, z], s: [0.5, 0.5, 0.05], c: "#2f68b0", shape: "ring", r: [0, Math.PI / 2, 0] });
  }
  // The shade tree's grate, the bench (a water bottle and a towel on it)
  // and the rules board by the path.
  block([YARD_TREE[0], 0.27, YARD_TREE[1]], [1.5, 0.02, 1.5], "#3d4144");
  {
    const [x, z] = YARD_BENCH;
    for (const dx of [-0.65, 0.65]) block([x + dx, 0.45, z], [0.12, 0.5, 0.5], "#576454");
    for (let k = 0; k < 3; k++) block([x, 0.73, z - 0.18 + k * 0.18], [1.7, 0.1, 0.15], "#b58b5e");
    block([x, 1.08, z + 0.32], [1.7, 0.35, 0.1], "#bd976d");
    apparatus.push({ p: [x + 0.45, 0.9, z - 0.05], s: [0.08, 0.24, 0.08], c: "#8fc8e0", shape: "column" });
    apparatus.push({ p: [x + 0.45, 1.03, z - 0.05], s: [0.05, 0.04, 0.05], c: "#2f68b0", shape: "column" });
    block([x - 0.3, 0.8, z], [0.42, 0.03, 0.34], "#f0e6d2");
    block([x - 0.3, 0.66, z - 0.2], [0.42, 0.2, 0.02], "#f0e6d2");
  }
  {
    const [x, z] = YARD_SIGN;
    for (const dx of [-0.6, 0.6]) rod([x + dx, 0.22, z], [x + dx, 1.6, z], 0.07, "#4a5058");
    block([x, 1.25, z], [1.5, 0.85, 0.06], "#2f5d4f");
    block([x, 1.25, z + 0.035], [1.38, 0.73, 0.01], "#f1ede4");
    block([x, 1.52, z + 0.042], [1.2, 0.1, 0.01], "#2f5d4f");
    // Pictograms of the machines, then lines of the rules.
    ["#e2b23a", "#3f8a5a", "#2f68b0", "#c8463a"].forEach((c, k) => block([x - 0.45 + k * 0.3, 1.3, z + 0.042], [0.18, 0.18, 0.01], c));
    for (let k = 0; k < 3; k++) block([x - 0.1, 1.08 - k * 0.09, z + 0.042], [1.0 - k * 0.2, 0.035, 0.01], "#7d8a92");
  }
}

// --- View ---------------------------------------------------------------
const cameraTarget = { x: 0, y: 0.6, z: 0 };
// From the south-west: Sungnyemun's roof (south-east of the yard) never hides a station.
const modeCamera = new ModeCamera([-45, 80, 100]);

function available() {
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

function WorkoutHud() {
  const set = useWorkout((s) => s.set);
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const [touch, setTouch] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!workoutActive() || e.isComposing) return;
      const k = e.key.toLowerCase();
      if (WALK_KEYS.has(k)) return stop();
      if (e.repeat || (k !== " " && !is("interact", k))) return;
      if (e.target instanceof HTMLElement && e.target.closest("button,input,textarea,select,a"))
        return;
      setTouch(false);
      e.preventDefault();
      e.stopImmediatePropagation();
      rep();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  if (!set || hidden) return null;
  const e = exercise(set.id);
  return (
    <Html
      onOcclude={screenOverlayNoOcclude}
      fullscreen
      portal={portal}
      zIndexRange={[70, 70]}
      style={{ pointerEvents: "none" }}
      calculatePosition={(_, __, size) => [size.width / 2, size.height / 2]}
    >
      <section
        className="workout-game"
        aria-label={`${e.name} workout`}
        onPointerDown={(ev) => {
          ev.stopPropagation();
          setTouch(ev.pointerType === "touch" || ev.pointerType === "pen");
        }}
      >
        <header className="workout-top">
          <div>
            <strong>{e.name}</strong>
            <span role="status">
              <b>{set.reps}</b> {set.reps === 1 ? "rep" : "reps"}
            </span>
          </div>
          <button className="workout-close" onClick={stop}>
            Done
          </button>
        </header>
        <div className="workout-foot">
          <button
            className="workout-tap"
            aria-label="Do a rep"
            onPointerDown={(ev) => {
              ev.preventDefault();
              rep();
            }}
            onClick={(ev) => {
              // Keyboard activation only; pointers already counted.
              if (ev.detail === 0) rep();
            }}
          >
            {touch ? "Tap for a rep" : (
              <>
                <kbd>Space</kbd> rep · walk off or <kbd>Esc</kbd> to stop
              </>
            )}
          </button>
        </div>
      </section>
    </Html>
  );
}

/**
 * The Korea workout yard: walk up to a station, press E (or the prompt) and
 * do as many reps as you like there; the avatar works the real apparatus.
 */
export function WorkoutYard() {
  const active = useGameMode((s) => s.active?.id === "workout");
  const [near, setNear] = useState<Exercise | null>(null);
  const timer = useRef(0);
  useFrame(({ camera, size }, delta) => {
    if (active) {
      const set = useWorkout.getState().set;
      if (set) {
        const e = exercise(set.id);
        runtime.x = e.spot[0];
        runtime.z = e.spot[1];
        runtime.heading = e.heading;
        cameraTarget.x = e.spot[0];
        cameraTarget.z = e.spot[1];
        modeCamera.frame(camera, size.width, size.height, cameraTarget, 6.5, Math.min(delta, 0.5), 1.1);
      }
      return;
    }
    timer.current += delta;
    if (timer.current < 0.15) return;
    timer.current = 0;
    const next =
      available() && !useGame.getState().near
        ? (workoutStationAt(runtime.x, runtime.z) ?? null)
        : null;
    setNear((old) => (old === next ? old : next));
  });
  // Any way the mode ends (Escape, travel, a scene change) clears the set.
  useEffect(
    () =>
      useGameMode.subscribe((s) => {
        if (s.active?.id === "workout") return;
        if (useWorkout.getState().set || playerPose.override === workoutPose) {
          playerPose.override = null;
          useWorkout.setState({ set: null });
        }
      }),
    [],
  );
  useEffect(() => {
    if (active) modeCamera.reset();
  }, [active]);
  useEffect(() => () => stop(), []);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !is("interact", e.key) ||
        e.repeat ||
        e.isComposing ||
        (e.target instanceof HTMLElement &&
          (e.target.matches("input,textarea,select") || e.target.isContentEditable)) ||
        !available() ||
        useGame.getState().near
      )
        return;
      const station = workoutStationAt(runtime.x, runtime.z);
      if (!station) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      begin(station.id);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  return (
    <group name="korea-workout-yard">
      <WorldSceneryParts parts={apparatus} />
      <NaturalTrees trees={yardTrees} />
      {active && <WorkoutHud />}
      {!active && near && (
        <Html position={[near.spot[0], 2.05, near.spot[1]]} center zIndexRange={[19, 0]}>
          <button
            type="button"
            className="side-quest-action"
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={() => begin(near.id)}
          >
            {near.name} · Train
            <KeyHint action="interact" />
          </button>
        </Html>
      )}
    </group>
  );
}
