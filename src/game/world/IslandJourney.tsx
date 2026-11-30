import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { setViewZoom, viewZoom } from "../engine/camera";
import { TELEPHOTO_FOV, zoomToDistance } from "../../stage/contract";
import { runtime, useGame } from "../core/store";
import { findPath } from "../core/world";
import { moveJourneyApproach } from "../core/journeyApproach";
import {
  canSwapWorld,
  cancelSwapsBack,
  journeyChase,
  journeyEase,
  journeyGate,
  journeyHour,
  journeyVeil,
  JOURNEY_SHOT,
  rideProgress,
} from "../core/journey";
import { boardingPose, journeyPose, journeyRidePose, journeyStairs } from "../core/journeyPath";
import type { TravelOption, TravelWorld } from "../core/travel";
import { WORLDS } from "../core/worlds";
import { autoHour, daylightClock, useTimeOfDay } from "../core/timeOfDay";
import { TIME_PRESETS } from "../core/daylight";
import { cue } from "../core/audio/cues";
import { exposeQa, qaEnabled } from "../../stage/qa";
import { Character } from "./Models";
import { JourneyTrain, PassengerStairs } from "./TravelVehicles";
import {
  ISLAND_CAMERA_OFFSET,
  islandCenter,
  islandViewShift,
  islandZoom,
} from "../core/islandCamera";
import { useWorldView } from "../core/worldView";
import { footstep, sound } from "../core/sound";
import { journeyAtmosphere } from "./env/atmosphere";
import { cloudGeometry, cloudLikeMaterial } from "./env/Clouds";
import { compileBehindVeil } from "./veilCompile";
import { FlyingJet, JetEffects, stepJet, type JetSignal } from "./JetFlight";

export type IslandTrip = TravelOption & {
  from: TravelWorld;
  origin: [number, number];
  heading: number;
};

/** WorldTravel asks the journey to cancel; the journey decides how. */
export type JourneyControl = { cancel: boolean };

/** Read-only journey state for QA captures (`window.__qa.journey`). */
export const journeyRuntime = {
  phase: "idle",
  p: 0,
  veil: 0,
  chase: 0,
  frozen: false,
  seek: null as number | null,
};
exposeQa({ journey: journeyRuntime });

const WISPS = 6;
const WISP_SPEED = 22;
const WISP_RANGE = 60;
const scratch = {
  offset: new THREE.Vector3(),
  overview: new THREE.Vector3(),
  chase: new THREE.Vector3(),
  look: new THREE.Vector3(),
  chaseLook: new THREE.Vector3(),
  forward: new THREE.Vector3(),
  right: new THREE.Vector3(),
  object: new THREE.Object3D(),
  tint: new THREE.Color(),
};
const up = new THREE.Vector3(0, 1, 0);
/** The jet's chase weight: in by liftoff (p ≈ 0.135, so the climb is never
 * seen from the far boarding framing), held through touchdown (p ≈ 0.87)
 * and the first ~1.5 s of the rollout, then out to the overview. */
const planeChase = (p: number, reduced: boolean) =>
  reduced ? 0 : p < 0.13 ? journeyEase(p / 0.13) : 1 - journeyEase((p - 0.955) / 0.045);

/**
 * The whole-island overview the hub cuts to when it takes the camera back
 * (diorama at zoom 1): the journey's last moments ease into exactly this
 * pose, so the hand-back is not a cut. Other views blend on their own.
 */
function hubOverview(world: TravelWorld, width: number, height: number, look: THREE.Vector3) {
  const view = useWorldView.getState();
  if (view.zoom !== 1 || view.view !== "diorama") return 0;
  const [cx, cz] = islandCenter(world);
  const [sx, sy, sz] = islandViewShift(world);
  look.set(cx + sx, sy + 0.7, cz + sz);
  return islandZoom(width, height, world);
}
const handBack = new THREE.Vector3();

/** The destination's hour as Auto (or the chosen preset) will show it. */
function destinationHour(world: TravelWorld) {
  const { mode } = useTimeOfDay.getState();
  return mode === "auto" ? autoHour(WORLDS[world].timeZone) : TIME_PRESETS[mode].hour;
}

export function IslandJourney({
  trip,
  world,
  reduced,
  control,
  onArrive,
  onSwapBack,
  onCancelled,
  onComplete,
}: {
  trip: IslandTrip;
  world: TravelWorld;
  reduced: boolean;
  control: RefObject<JourneyControl>;
  onArrive: () => void;
  onSwapBack: () => void;
  onCancelled: () => void;
  onComplete: () => void;
}) {
  const actor = useRef<THREE.Group>(null),
    vehicle = useRef<THREE.Group>(null),
    root = useRef<THREE.Group>(null);
  // The apron stairs at the origin's stand and at the destination's.
  const stairs = useRef<(THREE.Group | null)[]>([]);
  // The destination compiles behind the full veil before it is drawn.
  const veilCompile = useRef<ReturnType<typeof compileBehindVeil> | null>(null);
  const trainCars = useRef<THREE.Group>(null);
  const jet = useRef<JetSignal>({ stage: "approach", p: 0, board: 0, veil: 0, reduced });
  const wisps = useRef<THREE.InstancedMesh>(null);
  const wispMaterial = useMemo(cloudLikeMaterial, []);
  useEffect(() => () => wispMaterial.dispose(), [wispMaterial]);
  // Instance colours exist on the clouds too: same program, nothing links.
  useLayoutEffect(() => {
    const m = wisps.current;
    if (!m) return;
    for (let i = 0; i < WISPS; i++) m.setColorAt(i, WHITE);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  const previousWorld = useRef(world);
  const phase = useRef<"approach" | "board" | "ride" | "leave" | "cancel" | "done">(
    "approach",
  );
  const time = useRef(0),
    arrived = useRef(false);
  // The vehicle's parked pose per region (approach, board, leave), so the
  // frame loop does not rebuild it.
  const [parkedPoses] = useState(() => new Map<TravelWorld, ReturnType<typeof journeyPose>>());
  const parkedIn = (w: TravelWorld) => {
    let pose = parkedPoses.get(w);
    if (!pose) parkedPoses.set(w, (pose = journeyPose(trip.mode, 0, w)));
    return pose;
  };
  // The ride as one shot: its own clock (held while the swap waits for the
  // destination to be drawn), the veil and the sky's hour arc.
  const ride = useRef({
    seconds: 0,
    p: 0,
    veil: 0,
    chase: 0,
    frozen: false,
    hold: 0,
    presented: 0,
    settle: 0,
    hourFrom: 0,
    hourTo: 0,
    departed: false,
    approached: false,
    wisp: 0,
  });
  // Cancel: raise the veil, swap back behind it, pull the camera out into
  // the fog, then lower the veil over the origin.
  const cancelling = useRef({ stage: 0, chase0: 0, hour0: 0, frozenFrames: 0, hold: 0 });
  const gate = journeyGate(trip.mode, trip.from);
  // Compute once: switching the visible region must not re-run pathfinding.
  // A failed route keeps no waypoint: a straight walk to the gate can stall on
  // obstacles, so the journey skips the approach leg instead.
  const [route] = useState(() => {
    const path = findPath(trip.origin, [gate[0], gate[1]], trip.from);
    const endpoint: [number, number] = [gate[0], gate[1]];
    return { current: path.length ? [...path, endpoint] : path };
  });
  const position = useRef(
    new THREE.Vector3(trip.origin[0], 0.18, trip.origin[1]),
  );
  const { camera, size, gl, scene } = useThree();
  // Start from the live camera, not the passenger, so booking never cuts views.
  const focus = useRef(
    camera.position.clone().sub(new THREE.Vector3(...ISLAND_CAMERA_OFFSET)),
  );
  const color = useGame((state) => state.save.color);
  const hat = useGame((state) => state.save.hat);
  const offset = useRef(new THREE.Vector3(...ISLAND_CAMERA_OFFSET));
  const lookRotation = useRef(new THREE.Quaternion());
  const lookMatrix = useRef(new THREE.Matrix4());
  const desired = useRef(new THREE.Vector3());
  const walking = useRef(false);
  const speed = useRef(0);
  const stalled = useRef(0);
  // Whatever happens, never leave the sky held or veiled behind us.
  useEffect(
    () => () => {
      if (daylightClock.heldBy === "journey") daylightClock.heldBy = null;
      veilCompile.current?.reveal();
      journeyAtmosphere.veil = 0;
      journeyRuntime.phase = "idle";
      journeyRuntime.veil = 0;
      journeyRuntime.chase = 0;
    },
    [],
  );
  useFrame((_, delta) => {
    if (
      document.hidden ||
      useGame.getState().paused ||
      phase.current === "done"
    )
      return;
    const dt = Math.min(delta, 0.1);
    const plane = trip.mode === "plane";
    // This prop changes in the same commit as the scenery and railway.
    let pose = parkedIn(world);
    let progress = 0;
    let actorVisible = true;
    let heading = actor.current?.rotation.y ?? trip.heading;
    const r = ride.current;
    walking.current = false;
    time.current += dt;
    // Once landed (the walk off the stairs) the trip is over: a cancel then
    // would fly the visitor all the way back, so it is ignored.
    if (control.current?.cancel && phase.current === "leave") control.current.cancel = false;
    if (control.current?.cancel && phase.current !== "cancel") {
      control.current.cancel = false;
      // The store is the truth: it changes the moment onArrive() runs, the
      // `world` prop only after the hub re-renders.
      const shown = useGame.getState().world;
      if (r.veil <= 0 && world === trip.from && shown === trip.from && phase.current !== "ride") {
        // Nothing to hide: hand straight back, as before.
        phase.current = "done";
        onCancelled();
        return;
      }
      phase.current = "cancel";
      veilCompile.current?.reveal();
      cancelling.current = { stage: 0, chase0: r.chase, hour0: daylightClock.hour, frozenFrames: 0, hold: 0 };
      daylightClock.heldBy = "journey";
    }
    if (phase.current === "approach") {
      if (!route.current.length) {
        // The gate is unreachable on foot from here; board anyway rather than
        // walking into an obstacle forever.
        phase.current = "board";
        time.current = 0;
      } else {
        // Consume nearby grid nodes in the same frame instead of pausing at
        // each, easing up to speed and back down into the gate.
        const points = route.current;
        let remaining = Math.hypot(points[0][0] - position.current.x, points[0][1] - position.current.z);
        for (let i = 1; i < points.length; i++)
          remaining += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        speed.current = THREE.MathUtils.damp(
          speed.current,
          Math.min(6, Math.max(0.4, remaining * 3)),
          5,
          dt,
        );
        const [x, z] = moveJourneyApproach(
          position.current.x,
          position.current.z,
          route.current,
          (dt * speed.current) / 10,
          trip.from,
        );
        const dx = x - position.current.x,
          dz = z - position.current.z;
        const moved = Math.hypot(dx, dz);
        if (moved > 0.0001) {
          heading = Math.atan2(dx, dz);
          walking.current = true;
          stalled.current = 0;
        } else {
          // A waypoint blocked by drifted obstacles is skipped rather than
          // retried forever against a collider.
          stalled.current += dt;
          if (stalled.current > 1.5) {
            route.current.shift();
            stalled.current = 0;
          }
        }
        position.current.set(x, 0.18, z);
        if (!route.current.length) {
          phase.current = "board";
          time.current = 0;
        }
      }
    } else if (phase.current === "board") {
      const t = Math.min(1, time.current / (plane ? 3.2 : 2));
      const passenger = boardingPose(trip.mode, t, trip.from);
      position.current.set(passenger.x, passenger.y, passenger.z);
      heading = passenger.heading;
      actorVisible = passenger.visible;
      walking.current = t > 0.02 && t < 0.98;
      if (t === 1) {
        sound("chime");
        phase.current = "ride";
        time.current = 0;
        r.seconds = 0;
        r.hourFrom = daylightClock.hour;
        r.hourTo = destinationHour(trip.destination);
        daylightClock.heldBy = "journey";
      }
    } else if (phase.current === "ride") {
      const rideSeconds = reduced ? JOURNEY_SHOT.reducedSeconds : JOURNEY_SHOT.rideSeconds[trip.mode];
      if (r.frozen) {
        // Hold at the swap: compile the destination behind the veil (the
        // rest of the hub not drawn meanwhile), then until it has been drawn
        // twice. The hold cap still bounds the whole wait.
        r.hold += dt;
        if (world === trip.destination) {
          // Two frames for the new world's effects (merged batches, textures
          // assigned on mount) to settle, so the compile sees what draws.
          r.settle++;
          if (!veilCompile.current && root.current && r.settle >= 3)
            veilCompile.current = compileBehindVeil(gl, scene, camera, root.current);
          const compiling = veilCompile.current;
          if (compiling && (compiling.ready() || r.hold >= JOURNEY_SHOT.holdCap * 0.8))
            compiling.reveal();
          if (compiling?.ready()) r.presented++;
        }
        if (r.presented >= 3 || r.hold >= JOURNEY_SHOT.holdCap) {
          r.frozen = false;
          veilCompile.current?.reveal();
        }
      } else r.seconds += dt;
      // QA captures jump along the ride (`__qa.journey.seek = p`).
      if (qaEnabled() && journeyRuntime.seek !== null) {
        r.seconds = journeyRuntime.seek * rideSeconds;
        journeyRuntime.seek = null;
      }
      // Never past the midpoint without the swap: hold there (fully veiled)
      // until it happens, however large a frame's step was.
      const p = rideProgress(r.seconds, rideSeconds, arrived.current);
      if (!arrived.current) r.seconds = Math.min(r.seconds, p * rideSeconds);
      r.p = p;
      r.veil = journeyVeil(p, reduced, rideSeconds);
      r.chase = plane ? planeChase(p, reduced) : journeyChase(p, reduced);
      progress = p;
      if (!r.departed) {
        r.departed = true;
        cue("travel-depart");
      }
      if (!r.approached && p >= JOURNEY_SHOT.veilOut[1]) {
        r.approached = true;
        cue("travel-arrive");
      }
      daylightClock.hour = journeyHour(p, r.hourFrom, r.hourTo);
      pose = journeyRidePose(trip.mode, p, trip.from, trip.destination, world);
      if (trip.mode === "train" && previousWorld.current !== world) {
        const old = journeyPose("train", p, previousWorld.current);
        // Re-anchor the camera with the train when the offshore region changes,
        // rather than sliding the train across land between unlike rail rings.
        desired.current.set(pose.x - old.x, pose.y - old.y, pose.z - old.z);
        focus.current.add(desired.current);
        camera.position.add(desired.current);
      }
      previousWorld.current = world;
      position.current.set(pose.x, pose.y + 1, pose.z);
      actorVisible = false;
      // The world swaps only behind a complete veil (B7).
      if (p >= JOURNEY_SHOT.swap && !arrived.current && canSwapWorld(r.veil)) {
        arrived.current = true;
        sound("chime");
        onArrive();
        r.frozen = true;
        r.hold = 0;
        r.presented = 0;
        r.settle = 0;
      }
      if (p === 1) {
        phase.current = "leave";
        time.current = 0;
        r.veil = 0;
        r.chase = 0;
        // The destination's own clock takes over from here (Auto lands on the
        // same hour, so nothing moves).
        daylightClock.heldBy = null;
      }
    } else if (phase.current === "leave") {
      // The jet's stairs dock first (they wait clear of its taxi turn).
      const t = Math.min(1, Math.max(0, time.current - (plane ? STAIRS_DOCK : 0)) / (plane ? 3.2 : 2));
      const passenger = boardingPose(trip.mode, 1 - t, trip.destination);
      position.current.set(passenger.x, passenger.y, passenger.z);
      heading = passenger.heading + Math.PI;
      actorVisible = passenger.visible;
      walking.current = t > 0.02 && t < 0.98;
      if (t === 1) {
        phase.current = "done";
      }
    } else if (phase.current === "cancel") {
      const c = cancelling.current;
      progress = r.p;
      pose = journeyRidePose(trip.mode, r.p, trip.from, trip.destination, world);
      actorVisible = false;
      if (c.stage === 0) {
        // Raise the veil (from wherever it is).
        r.veil = Math.min(1, r.veil + dt / 0.6);
        if (canSwapWorld(r.veil)) {
          // From the store, not the prop: a cancel in the frame after the
          // swap still sees the prop at the origin.
          if (cancelSwapsBack(arrived.current, useGame.getState().world, trip.from)) onSwapBack();
          c.stage = 1;
          c.hold = 0;
          c.frozenFrames = 0;
        }
      } else if (c.stage === 1) {
        // Behind the veil: wait for the origin to be drawn, and pull the
        // camera back out into the fog so the vehicle fades into it.
        c.hold += dt;
        if (world === trip.from && useGame.getState().world === trip.from) c.frozenFrames++;
        r.chase = Math.max(0, r.chase - dt / 1.2);
        if (r.chase <= 0 && (c.frozenFrames >= 3 || c.hold >= JOURNEY_SHOT.holdCap)) c.stage = 2;
      } else {
        // Lower the veil over the origin, the hour easing back with it.
        r.veil = Math.max(0, r.veil - dt / 1.2);
        daylightClock.hour = journeyHour(
          JOURNEY_SHOT.hour[0] + (JOURNEY_SHOT.hour[1] - JOURNEY_SHOT.hour[0]) * (1 - r.veil),
          c.hour0,
          r.hourFrom,
        );
        if (r.veil <= 0) {
          daylightClock.heldBy = null;
          phase.current = "done";
        }
      }
    }
    journeyAtmosphere.veil = r.veil;
    journeyAtmosphere.near = plane ? JOURNEY_SHOT.veilNear : JOURNEY_SHOT.trainVeilNear;
    journeyAtmosphere.far = plane ? JOURNEY_SHOT.veilFar : JOURNEY_SHOT.trainVeilFar;
    journeyRuntime.phase = phase.current;
    journeyRuntime.p = r.p;
    journeyRuntime.veil = r.veil;
    journeyRuntime.chase = r.chase;
    journeyRuntime.frozen = r.frozen;
    if (walking.current) footstep();
    // Each stand's stairs only in its own region: drawn in the other one
    // they hung in its sky. The arrival's stairs dock once the jet stops.
    for (let i = 0; plane && i < 2; i++) {
      const s = stairs.current[i];
      const dock = !i ? 1 : phase.current === "leave" ? journeyEase(time.current / STAIRS_DOCK) : 0;
      if (s) s.visible = journeyStairs(i ? trip.destination : trip.from, world, dock, s.position);
    }
    if (actor.current) {
      actor.current.visible = actorVisible;
      actor.current.position.copy(position.current);
      const turn = Math.atan2(
        Math.sin(heading - actor.current.rotation.y),
        Math.cos(heading - actor.current.rotation.y),
      );
      actor.current.rotation.y += turn * (1 - Math.exp(-dt * 10));
    }
    // The vehicle hides only once the camera has fully pulled back into
    // the fog behind a complete veil (cancel), never in view.
    const vehicleShown = !(phase.current === "cancel" && cancelling.current.stage >= 1 && r.chase <= 0) && phase.current !== "done";
    let vehicleHeading = pose.heading;
    if (vehicle.current) {
      vehicle.current.visible = vehicleShown;
      if (trip.mode === "train") {
        vehicle.current.position.set(0, 0, 0);
        vehicle.current.rotation.set(0, 0, 0);
        const cars = trainCars.current?.children ?? NO_CARS;
        for (let coach = 0; coach < cars.length; coach++) {
          const p = journeyPose("train", progress, world, coach);
          cars[coach].position.set(p.x, p.y, p.z);
          cars[coach].rotation.set(0, p.heading, 0);
          if (coach === 0) vehicleHeading = p.heading;
        }
      } else {
        vehicle.current.position.set(pose.x, pose.y, pose.z);
        vehicle.current.rotation.set(
          reduced ? 0 : pose.pitch,
          pose.heading,
          reduced ? 0 : (pose.roll ?? 0),
          "YXZ",
        );
      }
    }
    // --- camera: the boarding/overview framing blended with a chase ---
    focus.current.lerp(position.current, 1 - Math.exp(-dt * 3));
    const zoom = THREE.MathUtils.damp(
      viewZoom(camera),
      Math.min(
        size.width / (reduced ? 55 : 38),
        Math.max(140, size.height - 140) / (reduced ? 48 : 32),
      ),
      4,
      dt,
    );
    // The last part of the trip eases into the hub's own overview pose.
    let finalZoom = zoom;
    let handWeight = 0;
    scratch.look.copy(focus.current);
    const leaveT = phase.current === "leave" || phase.current === "done"
      ? Math.min(1, time.current / (plane ? 3.2 : 2))
      : phase.current === "cancel" && cancelling.current.stage === 2
        ? 1 - r.veil
        : 0;
    if (leaveT > 0) {
      const hubZoom = hubOverview(
        phase.current === "cancel" ? trip.from : trip.destination,
        size.width,
        size.height,
        handBack,
      );
      if (hubZoom > 0) {
        handWeight = journeyEase(leaveT);
        scratch.look.lerp(handBack, handWeight);
        finalZoom = THREE.MathUtils.lerp(zoom, hubZoom, handWeight);
      }
    }
    // Same direction as the journey offset; telephoto distance for the zoom.
    const distance = zoomToDistance(finalZoom, Math.max(1, size.height), TELEPHOTO_FOV);
    scratch.offset.copy(offset.current).normalize().multiplyScalar(distance);
    scratch.overview.copy(scratch.look).add(scratch.offset);
    const w = r.chase;
    const perspective = camera as THREE.PerspectiveCamera;
    if (w > 0) {
      // Chase: behind and above the vehicle, looking a little ahead of it.
      scratch.forward.set(Math.sin(vehicleHeading), 0, Math.cos(vehicleHeading));
      const lead = trip.mode === "train" ? trainCars.current?.children[0]?.position : null;
      const at = lead ?? (vehicle.current?.position ?? position.current);
      if (plane) {
        // A three-quarter view from above, behind and on the inside of the
        // left-hand turn (where the banked jet shows its back), lifted with
        // the climb so the lens never sinks under the flight path. On the
        // approach it orbits round the left side to ahead of the jet, closer
        // and higher, and holds there through touchdown: the jet lands past
        // the terminal, so from behind its roof hid the tyre smoke, the
        // spoilers and the reversers.
        const near = journeyEase((progress - 0.76) / 0.1);
        const climb = Math.max(0, Math.min(0.4, -pose.pitch));
        const angle = Math.PI - 0.4 - (Math.PI - 1.15) * near,
          reach = 14 - 3 * near,
          along = reach * Math.cos(angle);
        scratch.right.crossVectors(scratch.forward, up);
        scratch.chase
          .copy(at)
          .addScaledVector(scratch.forward, along * Math.cos(climb))
          .addScaledVector(scratch.right, -reach * Math.sin(angle))
          .addScaledVector(up, Math.max(0, -along) * Math.sin(climb) + 3.6 + 2 * near);
        scratch.chaseLook.copy(at).addScaledVector(scratch.forward, 2.5 * (1 - near)).addScaledVector(up, 0.5);
      } else {
        scratch.chase
          .copy(at)
          .addScaledVector(scratch.forward, -JOURNEY_SHOT.chaseBack)
          .addScaledVector(up, JOURNEY_SHOT.chaseUp);
        scratch.chaseLook.copy(at).addScaledVector(scratch.forward, 4).addScaledVector(up, 0.6);
      }
      camera.position.lerpVectors(scratch.overview, scratch.chase, w);
      scratch.look.lerp(scratch.chaseLook, w);
    } else {
      camera.position.copy(scratch.overview);
    }
    lookMatrix.current.lookAt(camera.position, scratch.look, camera.up);
    lookRotation.current.setFromRotationMatrix(lookMatrix.current);
    // The overview's damped turn, tightening to a locked chase.
    camera.quaternion.slerp(
      lookRotation.current,
      THREE.MathUtils.lerp(1 - Math.exp(-dt * 4), 1, Math.max(w, handWeight)),
    );
    setViewZoom(camera, finalZoom, size.height);
    if (perspective.isPerspectiveCamera) {
      const fov = THREE.MathUtils.lerp(TELEPHOTO_FOV, JOURNEY_SHOT.chaseFov, w);
      const near = THREE.MathUtils.lerp(Math.max(0.1, distance * 0.04), 0.3, w);
      const far = distance + 700;
      if (perspective.fov !== fov || perspective.near !== near || perspective.far !== far) {
        perspective.fov = fov;
        perspective.near = near;
        perspective.far = far;
        perspective.updateProjectionMatrix();
      }
      camera.userData.viewDistance = distance;
    }
    // --- cloud wisps streaming past the vehicle while veiled ---
    const m = wisps.current;
    if (m) {
      const show = !reduced && r.veil > 0.001 && vehicleShown;
      m.count = show ? WISPS : 0;
      if (show) {
        r.wisp += dt;
        scratch.forward.set(Math.sin(vehicleHeading), 0, Math.cos(vehicleHeading));
        scratch.right.crossVectors(scratch.forward, up);
        const at = vehicle.current?.position ?? position.current;
        const lead = trip.mode === "train" ? trainCars.current?.children[0]?.position ?? at : at;
        const o = scratch.object;
        for (let i = 0; i < WISPS; i++) {
          const s = (r.wisp * WISP_SPEED + i * (WISP_RANGE / WISPS)) % WISP_RANGE;
          const side = i % 2 ? 1 : -1;
          const lateral = side * (7 + ((i * 37) % 6));
          const lift = ((i * 53) % 7) - 2.5;
          // Grow in ahead, shrink away behind: no wisp ever pops.
          const life = Math.sin((Math.PI * s) / WISP_RANGE);
          o.position
            .copy(lead)
            .addScaledVector(scratch.forward, 25 - s)
            .addScaledVector(scratch.right, lateral)
            .addScaledVector(up, lift);
          o.quaternion.copy(camera.quaternion);
          const width = (12 + ((i * 29) % 7)) * life;
          o.scale.set(width * (i % 3 ? 1 : -1), width, 1);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
        scratch.tint.copy(journeyFogColor).lerp(WHITE, 0.08);
        wispMaterial.color.copy(scratch.tint);
        wispMaterial.opacity = 0.6 * r.veil;
      }
    }
    if (plane) {
      const signal = jet.current;
      signal.stage = phase.current;
      signal.p = r.p;
      signal.veil = r.veil;
      signal.reduced = reduced;
      signal.board = phase.current === "board" ? Math.min(1, time.current / 3.2) : phase.current === "approach" ? 0 : 1;
      stepJet(signal, camera, dt);
    }
    if (phase.current === "done") {
      runtime.heading = actor.current?.rotation.y ?? heading;
      journeyAtmosphere.veil = 0;
      if (cancelling.current.stage === 2) onCancelled();
      else onComplete();
    }
  });
  const parked = journeyPose(trip.mode, 0, trip.from);
  const landed = journeyPose(trip.mode, 0, trip.destination);
  return (
    <group name="in-world-journey" ref={root}>
      <FogColorProbe />
      <group
        ref={actor}
        position={[trip.origin[0], 0.18, trip.origin[1]]}
        rotation={[0, trip.heading, 0]}
      >
        <Character
          player
          walking={walking}
          color={color}
          hat={hat}
          scale={0.65}
        />
      </group>
      {trip.mode === "plane" &&
        [parked, landed].map((p, i) => (
          <group
            key={i}
            ref={(g) => {
              stairs.current[i] = g;
            }}
            position={[p.x, p.y, p.z]}
          >
            <PassengerStairs />
          </group>
        ))}
      <group
        ref={vehicle}
        position={[parked.x, parked.y, parked.z]}
        rotation={[0, parked.heading, 0]}
      >
        {trip.mode === "plane" ? (
          <FlyingJet signal={jet} />
        ) : (
          <JourneyTrain carsRef={trainCars} />
        )}
      </group>
      {trip.mode === "plane" && <JetEffects signal={jet} vehicle={vehicle} />}
      <instancedMesh
        ref={wisps}
        args={[cloudGeometry, wispMaterial, WISPS]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
        raycast={() => undefined}
        dispose={null}
      />
    </group>
  );
}

/** The arrival's stairs dock over this long (s) before the passenger steps out. */
const STAIRS_DOCK = 0.6;
const WHITE = new THREE.Color(1, 1, 1);
const NO_CARS: THREE.Object3D[] = [];
/** The scene's fog colour (the sky's horizon), read each frame for the wisps. */
const journeyFogColor = new THREE.Color("#dce5c7");
function FogColorProbe() {
  useFrame(({ scene }) => {
    const fog = scene.fog as THREE.Fog | null;
    if (fog) journeyFogColor.copy(fog.color);
  });
  return null;
}
