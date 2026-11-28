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
  beatPhase,
  exercise,
  repLift,
  secondsLeft,
  setElapsed,
  setOver,
  startSet,
  tapSet,
  tickSet,
  workoutBestKey,
  workoutStationAt,
  type Exercise,
  type ExerciseId,
  type WorkoutSet,
} from "../../core/workout";
import type { Pose } from "../character/locomotion";
import { playerPose } from "../character/playerPose";
import { ResultCard } from "../../ui/ResultCard";
import { screenOverlayNoOcclude } from "../screenOverlay";
import { ModeCamera } from "./modeCamera";
import { beam, WorldSceneryParts, type SceneryPart } from "../WorldSceneryParts";
import * as THREE from "three";
import { exposeQa } from "../../../stage/qa";
import "./workout.css";

/** Count-in before the first beat (ms). */
const LEAD_MS = 1800;
type Result = {
  id: ExerciseId;
  reps: number;
  score: number;
  bestCombo: number;
  best: boolean;
};
export const useWorkout = create<{
  set: WorkoutSet | null;
  result: Result | null;
  /** When the current mode began (pose blend-in). */
  since: number;
}>(() => ({ set: null, result: null, since: 0 }));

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
    set: startSet(id, now + LEAD_MS),
    result: null,
    since: moved || !useWorkout.getState().set ? now : useWorkout.getState().since,
  });
  playerPose.override = workoutPose;
  sound("whistle", { gain: 0.35 });
}

function stop() {
  playerPose.override = null;
  useWorkout.setState({ set: null, result: null });
  if (workoutActive()) endGameMode();
}

function tap() {
  const { set, result } = useWorkout.getState();
  if (!set || result || !workoutActive()) return;
  const now = performance.now();
  if (setElapsed(set, now) < 0) return;
  const next = tapSet(tickSet(set, now), now);
  if (next === set) return;
  useWorkout.setState({ set: next });
  if (next.judgment === "Miss") sound("miss", { gain: 0.5 });
  else if (next.judgment === "Perfect")
    sound("perfect", { gain: 0.55, intensity: Math.min(1, next.combo / 10) });
  else sound("score", { gain: 0.45 });
}

function finish(set: WorkoutSet) {
  const g = useGame.getState();
  const best = g.recordBest(workoutBestKey(set.id), set.score);
  if (set.reps >= STAMP_REPS) g.earnStamp("korea.workout");
  useWorkout.setState({
    result: {
      id: set.id,
      reps: set.reps,
      score: set.score,
      bestCombo: set.bestCombo,
      best: best.improved && set.score > 0,
    },
  });
  sound(best.improved && set.score > 0 ? "win" : "chime", { gain: 0.5 });
}

// --- Poses (character units: hip at 0.8, the player drawn at 0.65) ---------
const SCALE = 0.65,
  BASE_Y = 0.18,
  SHOULDER_Y = 1.255,
  UPPER = 0.27,
  FORE = 0.245;
const units = (worldY: number) => (worldY - BASE_Y) / SCALE;
const BAR_HAND = units(1.6) - 0.04,
  DIP_HAND = units(0.95) + 0.04,
  MAT = units(0.3);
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
function workoutPose(p: Pose) {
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
    const bob = 0.335 + (0.755 - 0.335) * lift;
    const shoulder = SHOULDER_Y + bob,
      dx = 0.1;
    reach(Math.hypot(BAR_HAND - shoulder, dx));
    put(p, "bob", bob);
    put(p, "lean", 0.04);
    put(p, "chestPitch", -0.12 * lift);
    put(p, "headPitch", -0.22 * lift);
    arms(p, Math.PI - ik.alpha, ik.elbow, Math.atan2(dx, BAR_HAND - shoulder));
    legs(p, 0.25 + 0.15 * lift, 0.55 + 0.25 * lift, 0.35);
  } else if (set.id === "dip") {
    const bob = 0.525 - (0.525 - 0.245) * lift;
    const shoulder = SHOULDER_Y + bob,
      dx = 0.055;
    reach(Math.hypot(shoulder - DIP_HAND, dx));
    put(p, "bob", bob);
    put(p, "lean", 0.08 + 0.22 * lift);
    put(p, "chestPitch", 0.05 * lift);
    put(p, "headPitch", 0.05);
    arms(p, -ik.alpha, ik.elbow, Math.atan2(dx, shoulder - DIP_HAND));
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
  const result = useWorkout((s) => s.result);
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const ring = useRef<HTMLSpanElement>(null);
  const [left, setLeft] = useState(0);
  const [counting, setCounting] = useState(true);
  const [touch, setTouch] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  );
  useFrame(() => {
    const s = useWorkout.getState().set;
    if (!s || useWorkout.getState().result) return;
    const now = performance.now();
    const ticked = tickSet(s, now);
    if (ticked !== s) useWorkout.setState({ set: ticked });
    if (setOver(ticked, now)) return finish(ticked);
    const secs = secondsLeft(ticked, now);
    if (secs !== left) setLeft(secs);
    const lead = setElapsed(ticked, now) < 0;
    if (lead !== counting) setCounting(lead);
    if (ring.current) {
      // The ring closes onto the target on each beat.
      const phase = lead ? 0 : beatPhase(ticked, now);
      const toBeat = 1 - phase;
      ring.current.style.transform = `scale(${(1 + toBeat * 1.4).toFixed(3)})`;
      ring.current.style.opacity = (lead ? 0.25 : 0.35 + 0.65 * phase).toFixed(2);
    }
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!workoutActive() || e.repeat) return;
      setTouch(false);
      const k = e.key.toLowerCase();
      if (k !== " " && k !== "e") return;
      if (e.target instanceof HTMLElement && e.target.closest("button,input,textarea,select,a"))
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      tap();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  if (!set || hidden) return null;
  const e = exercise(set.id);
  const best = useGame.getState().save.bests?.[workoutBestKey(set.id)];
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
            <span>
              {result ? "Set done" : counting ? "Get ready" : `${left}s left`}
              {typeof best === "number" ? ` · Best ${best}` : ""}
            </span>
          </div>
          <button className="workout-close" onClick={stop}>
            Done
          </button>
        </header>
        {result ? (
          <div className="workout-bottom workout-result">
            <nav className="workout-switch" aria-label="Pick an exercise">
              {EXERCISES.map((x) => (
                <button key={x.id} aria-pressed={x.id === result.id} onClick={() => begin(x.id)}>
                  {x.name}
                </button>
              ))}
            </nav>
            <ResultCard
              score={result.score}
              unit="points"
              best={result.best}
              detail={`${result.reps} reps · best combo ${result.bestCombo}${result.reps >= STAMP_REPS ? "" : ` · ${STAMP_REPS} reps for the stamp`}`}
              onReplay={() => begin(result.id)}
              onBack={stop}
              backLabel="Done"
            />
          </div>
        ) : (
          <div className="workout-bottom">
            <div className="workout-score" role="status">
              <span>
                <b>{set.reps}</b> reps
              </span>
              <span className="workout-judgment" data-judgment={set.judgment} key={`${set.reps}:${set.misses}`}>
                {counting ? "Tap on the beat" : set.judgment || "Tap on the beat"}
                {set.combo > 1 && ` · ${set.combo} combo`}
              </span>
              <span>
                <b>{set.score}</b> pts
              </span>
            </div>
            <button
              className="workout-tap"
              aria-label="Rep on the beat"
              onPointerDown={(ev) => {
                ev.preventDefault();
                tap();
              }}
              onClick={(ev) => {
                // Keyboard activation only; pointers already tapped.
                if (ev.detail === 0) tap();
              }}
            >
              <span className="workout-target" aria-hidden="true">
                <span className="workout-ring" ref={ring} />
              </span>
              <span className="workout-tap-label">
                {touch ? "Tap on the beat" : "Space / E on the beat"}
              </span>
            </button>
          </div>
        )}
      </section>
    </Html>
  );
}

/**
 * The Korea workout yard: walk up to a station, press E (or the prompt) and
 * do a 20-second rhythm set there; the avatar works the real apparatus.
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
          useWorkout.setState({ set: null, result: null });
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
        e.key.toLowerCase() !== "e" ||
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
            <kbd>E</kbd>
          </button>
        </Html>
      )}
    </group>
  );
}
