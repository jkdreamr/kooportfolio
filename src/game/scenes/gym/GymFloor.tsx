import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { create } from "zustand";
import { runtime, useGame } from "../../core/store";
import { endGameMode, startGameMode, useGameMode } from "../../core/gameMode";
import { gymHooks, gymStation, type GymStation } from "../../core/gymStations";
import { doRep, repLift, startReps, type RepSet } from "../../core/reps";
import { sound } from "../../core/sound";
import type { Pose } from "../../world/character/locomotion";
import { playerPose } from "../../world/character/playerPose";
import { restPose } from "../../world/character/skeleton";
import { RigBatch, RigMeshes } from "../../world/character/CharacterRig";
import { outfitFor } from "../../world/character/cast";
import { compileOutfit } from "../../world/character/wardrobe";
import { villagers } from "../../core/npcs";
import {
  POSE_KEYS,
  elbowWorld,
  fkJoint,
  frame,
  handWorld,
} from "../../world/character/exercisePose";
import { ModeCamera } from "../../world/korea/modeCamera";
import { screenOverlayNoOcclude } from "../../world/screenOverlay";
import { GEOMETRY, pieceMaterial } from "../life/RoomLife";
import type { Shape } from "../life/kit";
import { exposeQa } from "../../../stage/qa";
import { EXERCISES, exerciseById, exercisesAt, solveExercise, type Ctx, type Exercise } from "./exercises";
import { buildGym, restMatrix, type Part } from "./equipment";
import { animate, type Live } from "./animate";
import "./gym-floor.css";

/**
 * The Stanford gym: walk up to any equipment and press the interact key
 * (gymStations.ts finds it); your own avatar gets on and every Space or tap
 * is one rep, as many as you like. J / L (or the arrows) switch between the
 * exercises a piece of equipment serves; walk off or Esc to stop.
 */
export const useGymFloor = create<{
  station: string | null;
  exercise: string | null;
  set: RepSet | null;
  since: number;
}>(() => ({ station: null, exercise: null, set: null, since: 0 }));

/** The last exercise used at each station (per visit). */
const lastAt = new Map<string, string>();
/** Exercises tried this visit (the Circuit stamp). */
const tried = new Set<string>();
export const CIRCUIT = 10;
/** QA builds: pin the rep height for stills. */
const gymQa = { lift: null as number | null, phase: null as number | null };
const active = () => useGameMode.getState().active?.id === "gym";
const counts = (e: Exercise) => e.unit !== "breath";

function begin(id: string, exerciseId?: string) {
  const station = gymStation(id);
  if (!station) return;
  if (!active() && !startGameMode("gym")) return;
  const list = exercisesAt(id);
  const e = (exerciseId && list.find((x) => x.id === exerciseId)) || exerciseById(lastAt.get(id) ?? "") || list[0];
  if (!e) return;
  if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  startPose();
  useGymFloor.setState({ station: id, exercise: e.id, set: startReps(e.id, e.repMs), since: performance.now() });
  lastAt.set(id, e.id);
  playerPose.override = gymPose;
}
function stop() {
  clear();
  if (active()) endGameMode();
}
function clear() {
  if (playerPose.override === gymPose) playerPose.override = null;
  const { station } = useGymFloor.getState();
  if (station) restStation(station);
  useGymFloor.setState({ station: null, exercise: null, set: null });
}
/** One press, one rep. */
function rep() {
  const { set, exercise } = useGymFloor.getState();
  const e = exerciseById(exercise ?? "");
  if (!set || !e || !active()) return;
  const next = doRep(set, performance.now());
  if (next === set) return;
  useGymFloor.setState({ set: next });
  sound("score", { gain: 0.25 });
  const g = useGame.getState();
  if (counts(e)) g.recordBest("gym.reps", next.reps);
  if (!tried.has(e.id)) {
    tried.add(e.id);
    if (tried.size === CIRCUIT) g.earnStamp("stanford.circuit");
  }
}
/** The previous or next exercise this equipment serves. */
function cycle(step: number) {
  const { station, exercise } = useGymFloor.getState();
  if (!station) return;
  const list = exercisesAt(station);
  if (list.length < 2) return;
  const i = list.findIndex((e) => e.id === exercise);
  const e = list[(i + step + list.length) % list.length];
  lastAt.set(station, e.id);
  useGymFloor.setState({ exercise: e.id, set: startReps(e.id, e.repMs), since: performance.now() });
}
gymHooks.begin = (id) => begin(id);
gymHooks.rep = rep;
// Any way the mode ends (Escape, travel, a scene change) clears the set.
useGameMode.subscribe((s) => {
  if (s.active?.id !== "gym" && useGymFloor.getState().station) clear();
});

// --- the pose -----------------------------------------------------------
const goal = restPose();
const cur = restPose();
const ctx: Ctx = {
  p: goal,
  t: 0,
  ph: 0,
  odd: false,
  now: 0,
  dt: 0,
  root: new THREE.Vector3(),
  hand: [null, null],
  foot: [null, null],
  toe: [0, 0],
  axis: "x",
};
const body = { x: 0, z: 0, heading: 0, last: 0 };
const v = new THREE.Vector3();
let started = false;
function startPose() {
  started = false;
  body.x = runtime.x;
  body.z = runtime.z;
  body.heading = runtime.heading;
}
const live: Live = {
  station: null as unknown as GymStation,
  ex: EXERCISES[0],
  t: 0,
  ph: 0,
  dt: 0,
  gripL: new THREE.Vector3(),
  gripR: new THREE.Vector3(),
  elbowL: new THREE.Vector3(),
  elbowR: new THREE.Vector3(),
  shoulders: new THREE.Vector3(),
  ankleL: new THREE.Vector3(),
  ankleR: new THREE.Vector3(),
  kneeL: new THREE.Vector3(),
  kneeR: new THREE.Vector3(),
  root: new THREE.Vector3(),
  axis: "x",
};
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Runs inside the player's Character each frame during a set. */
function gymPose(p: Pose) {
  const { set, station: id, exercise, since } = useGymFloor.getState();
  const station = gymStation(id ?? ""),
    e = exerciseById(exercise ?? "");
  if (!set || !station || !e) return;
  const now = performance.now();
  const dt = Math.min(0.05, body.last ? (now - body.last) / 1000 : 0.016);
  body.last = now;
  // The exercise's frame on the station.
  const turn = e.turn ?? 0,
    [ax, az] = e.at ?? [0, 0];
  const co = Math.cos(station.heading),
    si = Math.sin(station.heading);
  frame.x = station.x + ax * co + az * si;
  frame.z = station.z - ax * si + az * co;
  frame.heading = station.heading + turn;
  const phase = (now - set.repAt) / set.repMs;
  ctx.t = gymQa.lift ?? repLift(set, now);
  ctx.ph = gymQa.phase ?? (phase >= 0 && phase < 1 ? phase : 0);
  ctx.odd = set.reps % 2 === 1;
  ctx.now = now;
  ctx.dt = dt;
  solveExercise(e, ctx);
  // Ease in from the walking pose, then track the goal closely (no pops
  // when a compound move changes phase or the exercise changes).
  if (!started) {
    for (const k of POSE_KEYS) cur[k] = p[k];
    started = true;
  }
  const rate = 7 + 23 * Math.min(1, (now - since) / 700);
  const k = 1 - Math.exp(-dt * rate);
  for (const key of POSE_KEYS) cur[key] += (goal[key] - cur[key]) * k;
  for (const key of POSE_KEYS) p[key] = cur[key];
  p.walk = 0;
  // The root slides onto the station (and with hips that travel).
  const rx = frame.x + ctx.root.x * Math.cos(frame.heading) + ctx.root.z * Math.sin(frame.heading),
    rz = frame.z - ctx.root.x * Math.sin(frame.heading) + ctx.root.z * Math.cos(frame.heading);
  body.x += (rx - body.x) * k;
  body.z += (rz - body.z) * k;
  body.heading += angle(frame.heading - body.heading) * k;
  runtime.x = body.x;
  runtime.z = body.z;
  runtime.heading = body.heading;
  if (avatar.current) {
    avatar.current.position.set(body.x, 0.18, body.z);
    avatar.current.rotation.y = body.heading;
  }
  // Implements follow the pose as drawn.
  glue(p, station, e, ctx, dt, body.x, body.z, body.heading);
  flush();
}
/** Glue a station's implements to a pose drawn with its root at (x, z). */
function glue(p: Pose, station: GymStation, e: Exercise, c: Ctx, dt: number, x: number, z: number, heading: number) {
  frame.x = x;
  frame.z = z;
  frame.heading = heading;
  handWorld(p, 1, live.gripL);
  elbowWorld(1, live.elbowL);
  fkJoint("ankleL", live.ankleL);
  fkJoint("kneeL", live.kneeL);
  v.copy(fkJoint("shoulderL", live.shoulders));
  handWorld(p, -1, live.gripR);
  elbowWorld(-1, live.elbowR);
  fkJoint("ankleR", live.ankleR);
  fkJoint("kneeR", live.kneeR);
  live.shoulders.add(fkJoint("shoulderR", v)).multiplyScalar(0.5);
  live.root.set(x, 0, z);
  live.station = station;
  live.ex = e;
  live.t = c.t;
  live.ph = c.ph;
  live.dt = dt;
  live.axis = c.axis;
  const parts = buildGym().parts[station.id];
  if (parts) animate(parts, live, writePart);
}

// --- regulars: a few gym-goers working out on their own loops --------------
// prettier-ignore
const REGULARS: [string, string, string, string?][] = [
  ["rack", "squat", "lifter"], ["treadmill", "run", "runner"], ["bike", "cycle", "gym-walker", "#7a5578"],
  ["latpull", "lat-pulldown", "lifter", "#4f86a0"], ["matb", "crunch", "runner", "#c98a4b"],
  ["ropes", "battle-ropes", "lifter", "#a44b35"], ["kettlebells", "kb-swing", "gym-walker", "#3f6b45"],
];
const crowdCtx: Ctx = { ...ctx, p: restPose(), root: new THREE.Vector3(), hand: [null, null], foot: [null, null], toe: [0, 0] };
const crowdBase = new THREE.Matrix4(),
  crowdScale = new THREE.Matrix4().makeScale(0.65, 0.65, 0.65);
function regulars() {
  const looks = REGULARS.map(([, , who, color]) => {
    const v = villagers.find((n) => n.id === who) ?? { ...villagers[0], id: who };
    return compileOutfit(outfitFor(color ? { ...v, color } : v));
  });
  return { looks, batch: new RigBatch(looks) };
}
function GymRegulars() {
  const { looks, batch } = useMemo(regulars, []);
  useFrame((_, delta) => {
    const now = performance.now(),
      dt = Math.min(delta, 0.05),
      mine = useGymFloor.getState().station;
    let n = 0;
    REGULARS.forEach(([id, exId], i) => {
      const station = gymStation(id),
        e = exerciseById(exId);
      // Someone steps off when you take their station.
      if (!station || !e || id === mine) return;
      // A rep, a breath, another rep: each on their own clock.
      const period = e.repMs * (e.unit === "rep" ? 1.7 : 1),
        u = ((now + i * 977) % period) / e.repMs;
      crowdCtx.ph = u < 1 ? u : 0;
      crowdCtx.t = u < 1 ? Math.sin(u * Math.PI) ** 0.8 : 0;
      crowdCtx.odd = Math.floor((now + i * 977) / period) % 2 === 1;
      crowdCtx.dt = dt;
      crowdCtx.now = now;
      frame.x = station.x;
      frame.z = station.z;
      frame.heading = station.heading;
      solveExercise(e, crowdCtx);
      const co = Math.cos(station.heading),
        si = Math.sin(station.heading),
        r = crowdCtx.root;
      const x = station.x + r.x * co + r.z * si,
        z = station.z - r.x * si + r.z * co;
      crowdBase.makeRotationY(station.heading).setPosition(x, 0.18, z).multiply(crowdScale);
      batch.write(n++, crowdCtx.p, crowdBase, looks[i]);
      glue(crowdCtx.p, station, e, crowdCtx, dt, x, z, station.heading);
    });
    batch.commit(n);
    flush();
  });
  return (
    <group name="gym-regulars">
      <RigMeshes batch={batch} />
    </group>
  );
}

// --- the moving implements' meshes --------------------------------------
const SHAPES: Shape[] = ["slab", "cyl"];
const meshes: Partial<Record<Shape, THREE.InstancedMesh>> = {};
const dirty: Record<string, [number, number]> = {};
const avatar: { current: THREE.Object3D | null } = { current: null };
function writePart(part: Part, m: THREE.Matrix4) {
  const mesh = meshes[part.shape];
  if (!mesh || part.i < 0) return;
  mesh.setMatrixAt(part.i, m);
  const d = (dirty[part.shape] ??= [Infinity, -1]);
  d[0] = Math.min(d[0], part.i);
  d[1] = Math.max(d[1], part.i);
}
function flush() {
  for (const shape of SHAPES) {
    const d = dirty[shape],
      mesh = meshes[shape];
    if (!d || !mesh || d[1] < 0) continue;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(d[0] * 16, (d[1] - d[0] + 1) * 16);
    mesh.instanceMatrix.needsUpdate = true;
    d[0] = Infinity;
    d[1] = -1;
  }
}
const restM = new THREE.Matrix4();
function restStation(id: string) {
  const parts = buildGym().parts[id];
  if (!parts) return;
  for (const part of Object.values(parts)) writePart(part, restMatrix(part, restM));
  flush();
}

/** All of one shape: the equipment, and its implements at the end. */
function ShapeBatch({ shape }: { shape: Shape }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const pieces = buildGym().pieces[shape];
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const color = new THREE.Color(),
      matrix = new THREE.Matrix4(),
      part = { shape, i: 0, rest: pieces[0] } as Part;
    pieces.forEach((piece, i) => {
      part.rest = piece;
      mesh.setMatrixAt(i, restMatrix(part, matrix));
      mesh.setColorAt(i, color.set(piece.c));
    });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    meshes[shape] = mesh;
    return () => {
      if (meshes[shape] === mesh) delete meshes[shape];
    };
  }, [shape, pieces]);
  if (!pieces.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[GEOMETRY[shape], pieceMaterial, pieces.length]}
      castShadow
      receiveShadow
      dispose={null}
      userData={{ noBake: true }}
    />
  );
}

// --- view -------------------------------------------------------------------
const modeCamera = new ModeCamera([15, 21, 25]);
const look = new THREE.Vector3(),
  framed = { id: "" };
const WALK = new Set(["w", "a", "s", "d", "arrowup", "arrowdown"]);
const UNIT: Record<Exercise["unit"], [string, string]> = {
  rep: ["rep", "reps"],
  stride: ["stride", "strides"],
  stroke: ["stroke", "strokes"],
  breath: ["breath", "breaths"],
  skip: ["skip", "skips"],
};

function GymHud() {
  const { set, station, exercise } = useGymFloor();
  const hidden = useGame((s) => s.paused || s.panel !== "none");
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const [touch, setTouch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (!active() || ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      const many = exercisesAt(useGymFloor.getState().station ?? "").length > 1;
      if (WALK.has(k) || (!many && (k === "arrowleft" || k === "arrowright"))) return stop();
      if (ev.target instanceof HTMLElement && ev.target.closest("input,textarea,select")) return;
      if (k === "j" || k === "l" || k === "arrowleft" || k === "arrowright") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (!ev.repeat) cycle(k === "j" || k === "arrowleft" ? -1 : 1);
        return;
      }
      if (k !== " " || ev.repeat) return;
      if (ev.target instanceof HTMLElement && ev.target.closest("button,a")) return;
      setTouch(false);
      ev.preventDefault();
      ev.stopImmediatePropagation();
      rep();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const e = exerciseById(exercise ?? "");
  if (!set || !e || hidden) return null;
  const many = exercisesAt(station ?? "").length > 1;
  const [one, more] = UNIT[e.unit];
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
        className="gym-floor"
        aria-label={`${e.name} at the gym`}
        onPointerDown={(ev) => {
          ev.stopPropagation();
          setTouch(ev.pointerType === "touch" || ev.pointerType === "pen");
        }}
      >
        <div className="gym-floor-bar">
          {many && (
            <button className="gym-floor-step" aria-label="Previous exercise" onClick={() => cycle(-1)}>
              ‹
            </button>
          )}
          <button
            className="gym-floor-rep"
            aria-label={`Do one ${one}`}
            onPointerDown={(ev) => {
              ev.preventDefault();
              rep();
            }}
            onClick={(ev) => {
              if (ev.detail === 0) rep();
            }}
          >
            <strong>{e.name}</strong>
            <span role="status">
              <b>{set.reps}</b> {set.reps === 1 ? one : more}
            </span>
            <small>
              {touch ? `Tap for a ${one}` : (
                <>
                  <kbd>Space</kbd> {one}
                  {many && (
                    <>
                      {" · "}
                      <kbd>J</kbd>
                      <kbd>L</kbd> switch
                    </>
                  )}
                  {" · "}
                  <kbd>Esc</kbd> stop
                </>
              )}
            </small>
          </button>
          {many && (
            <button className="gym-floor-step" aria-label="Next exercise" onClick={() => cycle(1)}>
              ›
            </button>
          )}
          <button className="gym-floor-done" onClick={stop}>
            Done
          </button>
        </div>
      </section>
    </Html>
  );
}

/** The gym's implements, its sets, HUD and camera. */
export function GymFloor() {
  const playing = useGameMode((s) => s.active?.id === "gym");
  const scene = useThree((s) => s.scene);
  useFrame(({ camera, size }, delta) => {
    if (!avatar.current?.parent) avatar.current = scene.getObjectByName("scene-root")?.getObjectByName("village-player") ?? null;
    if (!playing) return;
    const { station: id } = useGymFloor.getState();
    const station = gymStation(id ?? "");
    if (!station) return;
    if (station.id !== framed.id) {
      framed.id = station.id;
      modeCamera.reset();
    }
    look.set(station.x, 0.62, station.z);
    modeCamera.frame(camera, size.width, size.height, look, size.width < size.height ? 3.4 : 3.6, Math.min(delta, 0.5), 0.15);
  });
  useEffect(() => {
    if (!playing) framed.id = "";
  }, [playing]);
  useEffect(
    () => () => {
      stop();
      tried.clear();
      lastAt.clear();
    },
    [],
  );
  return (
    <group name="gym-floor">
      {SHAPES.map((shape) => (
        <ShapeBatch key={shape} shape={shape} />
      ))}
      <GymRegulars />
      {playing && <GymHud />}
    </group>
  );
}

exposeQa({
  gym: {
    stations: () => [...new Set(EXERCISES.map((e) => e.station))],
    exercises: () => EXERCISES.map((e) => ({ id: e.id, station: e.station, name: e.name })),
    start: (id: string, exerciseId?: string) => begin(id, exerciseId),
    lift: (value: number | null, phase: number | null = null) => {
      gymQa.lift = value;
      gymQa.phase = phase;
    },
    rep,
    cycle,
    stop,
    state: () => useGymFloor.getState(),
  },
});
