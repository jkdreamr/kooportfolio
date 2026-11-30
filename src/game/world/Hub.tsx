import { GOLF_SITES } from "../core/golfSites";
import { Suspense, lazy, useLayoutEffect, useRef, useState } from "react";
import { gameInputEnabled, useStage } from "../../stage/contract";
import { aimCamera, viewZoom } from "../engine/camera";
import {
  applyViewPose,
  azimuthOf,
  boomObstacleList,
  obstacleAt,
  dioramaPose,
  easeView,
  exploreLens,
  explorePose,
  makeViewPose,
  mixView,
  stepViewProgress,
  stepBoomSpring,
  stepSpring,
  buildTreeGrid,
  emptyTreeGrid,
  treeBlocked,
  EXPLORE_ELEVATION,
  EXPLORE_LOOK_HEIGHT,
  BOOM_HIDE_DISTANCE,
  BOOM_MIN_DISTANCE,
  VIEW_BLEND_SECONDS,
  VIEW_BLEND_SECONDS_REDUCED,
} from "../engine/view";
import { TELEPHOTO_FOV } from "../../stage/contract";
import { terrainHeightAt } from "../core/terrain";
import type { WorldId } from "../core/worlds";
import { useWorldActive } from "../engine/active";
import { rig } from "../engine/Engine";
import { Environment } from "./env";
import { StaticBatch } from "./StaticBatch";
import { GlazedPanel } from "./GlazedPanel";
import { RegionalActivities, useActivities } from "./RegionalActivities";
// Own chunk (engine budget), and mounted here, not in KoreaWorldEnvironment:
// core/world imports that file. Same material program as the scenery parts.
const HanRiverLife = lazy(() =>
  import("./korea/HanRiverLife").then((m) => ({ default: m.HanRiverLife })),
);
const LandmarkHistory = lazy(() =>
  import("./LandmarkHistory").then((m) => ({ default: m.LandmarkHistory })),
);
// The golf starter's pavilions: their own chunk (engine budget).
const GolfPavilion = lazy(() => import("./GolfPavilion").then((m) => ({ default: m.GolfPavilion })));
const WorkoutYard = lazy(() =>
  import("./korea/WorkoutYard").then((m) => ({ default: m.WorkoutYard })),
);
const FoodMarket = lazy(() => import("./korea/food/FoodMarket").then((m) => ({ default: m.FoodMarket })));
import { carriedIn } from "../core/carry";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  Box,
  Ball,
  Bench,
  Character,
  Cylinder,
  House,
  Ring,
} from "./Models";
import { runtime, useGame, walkTo } from "../core/store";
import { keys, movement, movementSpeed } from "../core/input";
import { held, WALK_LOOK_KEYS } from "../core/keymap";
import { footstep } from "../core/sound";
import {
  canStand,
  doorsInWorld,
  landmarkActionAt,
  moveWorld,
  walkHeightAt,
} from "../core/world";
import { HILL, easeFloor, hillCentre } from "../core/walkSurfaces";
import { installStepFloors } from "../core/walkSteps";
// The buildings' front steps are climbable from the first frame; the hill's
// stairs and the decks come with OutdoorLife (core/walkFloors).
installStepFloors();
import { playerSeat, sitRootY, stepSeatBlend } from "../core/seats";
import { LabelProjection } from "./Labels";
import { Landscape } from "./Landscape";
import { IslandUnderside } from "./IslandUnderside";
import { IslandTerrain } from "./IslandTerrain";
import { VillageGardens } from "./VillageGardens";
import { HomeWorldEnvironment } from "./HomeWorldEnvironment";
import { HomeBuildingArt } from "./HomeBuildingArt";
import { KoreaWorldEnvironment } from "./KoreaWorldEnvironment";
import { Bulletin } from "./Bulletin";
import { roomFor } from "../core/room";
import { avatarMode, useGameMode } from "../core/gameMode";
import { gymStationAt } from "../core/gymStations";
import { orbit, orbitReset, stepOrbit, useWorldView, viewRuntime } from "../core/worldView";
import {
  PAINTED_HEADING,
  stepWalkLook,
  walkInput,
  walkLook,
  walkLookReset,
  walkRig,
} from "../core/walkLook";
import { exposeQa, qaEnabled } from "../../stage/qa";
import {
  islandCenter,
  islandZoom,
  islandFollow,
  islandViewShift,
  ISLAND_CAMERA_OFFSET,
} from "../core/islandCamera";
import { NpcCrowd } from "./VillageNpcs";
// Sitting, the garden's life: its own chunk (the engine is at budget).
const OutdoorLife = lazy(() =>
  import("./OutdoorLife").then((m) => ({ default: m.OutdoorLife })),
);
import { useInteractables } from "../core/interactables";
import { applyQaCamera } from "./qaCamera";
import { nearbyNpcId, talkFocus } from "../core/npcState";
import { BadmintonPavilion } from "../scenes/BadmintonCourt";
import { Wildlife } from "./Wildlife";
import { WritingShell } from "./WritingShell";
import { StadiumBuilding } from "../scenes/StadiumArchitecture";
import { MovieTheaterBuilding } from "../scenes/MovieTheater";
import { IslandTrain } from "./IslandTrain";
import { WorldTravel } from "./WorldTravel";
import { WORLD_ELLIPSE } from "../../shared/world-bounds";
import { PhotoBooth } from "./PhotoBooth";
import { PhotoBoothView } from "./PhotoBoothView";
import { isNearPhotoBooth } from "../core/photoBoothLayout";
import { allCrowns, crownVersion } from "./env/foliage";
import { STANFORD_BULLETIN } from "../../shared/stanford-transport";
import { SkateParkBuilding } from "../scenes/SkateParkBuilding";
import { BeatLabShell, MathLabShell } from "./LabBuildings";
import { GoShell } from "./GoShell";
import { HooverKey } from "./HooverTowerDoor";
import { HOOVER, HOOVER_KEY, HOOVER_STASH } from "../core/hoover";
import { moveInterior, roomFloor, roomFloorAt } from "../core/houseRooms";
import {
  KappaShell,
  CognitionShell,
  KitchenShell,
  GymShell,
} from "./VillageBuildings";

/** Rig blend when travel, the train or a game mode takes or returns the hub
 * camera: position and fov (42° explore ↔ 20° telephoto) ease together,
 * ≤ ~2°/frame at 30 fps. */
const HANDOFF_BLEND_SECONDS = 0.8;

const reducedMotion =
  typeof matchMedia === "function"
    ? matchMedia("(prefers-reduced-motion: reduce)")
    : null;

/** Solid boxes the explore boom must stay out of: building footprints,
 * [cx, cz, halfX, halfZ, roofY]. Cached per world (doorsInWorld allocates). */
const boomSolids = new Map<WorldId, readonly (readonly number[])[]>();
function solidsFor(world: WorldId) {
  let solids = boomSolids.get(world);
  if (!solids) {
    solids = doorsInWorld(world).map(({ footprint, anchor }) => [
      footprint[0],
      footprint[1],
      footprint[2] + 0.4,
      footprint[3] + 0.4,
      anchor[1],
    ]);
    boomSolids.set(world, solids);
  }
  return solids;
}
/** doorsInWorld allocates a fresh list per call: the walker asks every
 * frame, so keep one per world. */
const worldDoors = new Map<WorldId, ReturnType<typeof doorsInWorld>>();
function doorsFor(world: WorldId) {
  let list = worldDoors.get(world);
  if (!list) {
    list = doorsInWorld(world);
    worldDoors.set(world, list);
  }
  return list;
}
let boomWorld: WorldId = "home";
/** The boom's look point: the crown the player stands under is ignored. */
const boomOrigin = { x: 0, z: 0 };
/** Every registered tree crown (village trees and groves), binned once per
 * change of the crown registry; queried without allocation. */
let treeGrid = emptyTreeGrid();
let treeGridVersion = -1;
function refreshTreeGrid() {
  const version = crownVersion();
  if (version === treeGridVersion) return;
  treeGridVersion = version;
  treeGrid = buildTreeGrid(
    allCrowns().map(({ p, s }) => [
      p[0],
      p[1],
      p[2],
      Math.max(Math.abs(s[0]), Math.abs(s[1]), Math.abs(s[2])),
    ]),
  );
}
/** Rotate a horizontal vector about +Y by `angle` (as Object3D.rotateY). */
function yawX(x: number, z: number, angle: number) {
  return x * Math.cos(angle) + z * Math.sin(angle);
}
function yawZ(x: number, z: number, angle: number) {
  return z * Math.cos(angle) - x * Math.sin(angle);
}

function boomBlocked(x: number, z: number, y: number) {
  const solids = solidsFor(boomWorld);
  for (let i = 0; i < solids.length; i++) {
    const [cx, cz, hx, hz, top] = solids[i];
    if (y < top && Math.abs(x - cx) < hx && Math.abs(z - cz) < hz) return true;
  }
  if (treeBlocked(treeGrid, x, z, y, boomOrigin.x, boomOrigin.z)) return true;
  // Every other walk solid with a height, and the roofs you walk under
  // (core/cameraSolids, via the lazy walk rig).
  if (walkRig.blocked?.(x, z, y)) return true;
  // The stargazing hill's mound (three stacked tiers): the boom stays out.
  const [hx, hz] = hillCentre(boomWorld);
  const r = Math.hypot(x - hx, z - hz - HILL.footZ);
  if (r < HILL.footRadius && y < (r < HILL.topRadius ? HILL.padY : r < 5.3 ? 2.05 : 1.3) + 0.1)
    return true;
  return terrainHeightAt(x, z, boomWorld) > y - 0.6;
}

/** The walk rig (cursor follow, pointer lock, camera solids) is its own
 * chunk, imported from here so it shares the engine's modules. */
let walkRigRequested = false;
function loadWalkRig() {
  if (walkRigRequested) return;
  walkRigRequested = true;
  void import("./walkRig").catch(() => (walkRigRequested = false));
}
const ISLAND_CAMERA_OFFSET_V = {
  x: ISLAND_CAMERA_OFFSET[0],
  y: ISLAND_CAMERA_OFFSET[1],
  z: ISLAND_CAMERA_OFFSET[2],
};
/** QA: the walk camera as last framed (`__qa.walkCam()`). */
const walkCam = { yaw: 0, pitch: 0, distance: 0, safe: 0, elevation: 0, hidden: false, blend: 0 };
if (qaEnabled())
  exposeQa({
    walkCam: () => {
      const camera = (window as unknown as { __qa: { camera?: THREE.Camera } }).__qa.camera;
      const p = camera?.position;
      return {
        ...walkCam,
        inSolid: p ? boomBlocked(p.x, p.z, p.y) || obstacleAt(boomObstacleList(), p.x, p.z, p.y) : null,
        camera: p ? [p.x, p.y, p.z] : null,
        base: azimuthOf(ISLAND_CAMERA_OFFSET_V),
      };
    },
    /** Which part of the boom test blocks a point. */
    boomProbe: (x: number, z: number, y: number) => {
      const out: string[] = [];
      const solids = solidsFor(boomWorld);
      for (const [cx, cz, hx, hz, top] of solids)
        if (y < top && Math.abs(x - cx) < hx && Math.abs(z - cz) < hz) out.push(`door ${cx},${cz}`);
      if (treeBlocked(treeGrid, x, z, y, boomOrigin.x, boomOrigin.z)) out.push("tree");
      if (walkRig.blocked?.(x, z, y)) out.push("cameraSolid");
      if (terrainHeightAt(x, z, boomWorld) > y - 0.6) out.push(`terrain ${terrainHeightAt(x, z, boomWorld).toFixed(2)}`);
      if (obstacleAt(boomObstacleList(), x, z, y)) out.push("obstacle");
      if (boomBlocked(x, z, y) && !out.length) out.push("hill");
      return out;
    },
    /** Point the walk camera from azimuth `az` (target → camera). */
    setWalkAzimuth: (az: number) => {
      walkLook.yaw = az - azimuthOf(ISLAND_CAMERA_OFFSET_V);
      walkLook.idle = 0;
    },
  });

export function Walker({
  interior = false,
  locked = false,
  followCamera = true,
}: {
  interior?: boolean;
  locked?: boolean;
  followCamera?: boolean;
}) {
  const avatar = useRef<THREE.Group>(null),
    color = useGame((s) => s.save.color),
    hat = useGame((s) => s.save.hat);
  // False while the hub is parked behind an interior: no movement, no camera.
  const active = useWorldActive();
  const playing = useGameMode((s) => !!s.active && !avatarMode(s.active.id));
  const { camera, size, gl } = useThree();
  const follow = useRef(new THREE.Vector3()),
    desired = useRef(new THREE.Vector3()),
    offset = useRef(new THREE.Vector3()),
    // The village view's offset: the overview turned by the look-around.
    orbitOffset = useRef(new THREE.Vector3()),
    // The walk view's offset: the fixed heading turned by its look-around.
    walkOffset = useRef(new THREE.Vector3()),
    look = useRef(new THREE.Vector3()),
    // Scene and world the follow camera last framed (compared field by
    // field: no per-frame key string).
    cameraScene = useRef({ scene: "", world: "" }),
    // The drawn lift above the lawn (stairs, the hill's summit, a seat).
    lift = useRef({ floor: 0, seatTop: 0, own: false });
  // Second view (explore): poses, raw toggle progress, damped boom.
  const views = useRef({
    diorama: makeViewPose(),
    explore: makeViewPose(),
    mixed: makeViewPose(),
    focus: new THREE.Vector3(),
    feet: new THREE.Vector3(),
    pivot: new THREE.Vector3(),
    // Boom length and pitch ride critically damped springs (B13).
    boomDistance: { value: 10, velocity: 0 },
    boomElevation: { value: EXPLORE_ELEVATION, velocity: 0 },
    safe: { distance: 10, elevation: EXPLORE_ELEVATION },
    progress: 0,
    dioramaZoom: 1,
    ownsLens: false,
    resumed: false,
    /** Another controller took the camera; the first hub frame after it
     * returns goes straight to the saved view instead of ramping up from
     * the far diorama pose. */
    handedOff: false,
    /** The player is hidden: the boom is too short to frame them. */
    hidden: false,
    /** Seconds the boom has been squeezed while walking (whiskers). */
    squeezed: 0,
    /** Whisker direction (−1, 0, +1) and frames until it is looked up again. */
    swing: 0,
    swingAge: 0,
    /** Over-the-shoulder shift, eased to 0 in a narrow lane. */
    shoulder: 1,
  });
  // The first frame faces the landing heading (a hero spot's, B14) instead
  // of turning to it.
  useLayoutEffect(() => {
    if (avatar.current) avatar.current.rotation.y = runtime.heading;
  }, []);
  useFrame((_, delta) => {
    if (!active) {
      // Parked behind an interior: explore-only work elsewhere stops.
      if (!interior) {
        viewRuntime.blend = 0;
        viewRuntime.effective = "diorama";
        views.current.resumed = true;
      }
      return;
    }
    const state = useGame.getState(),
      dt = Math.min(delta, 0.04);
    if (locked || useGameMode.getState().active) {
      runtime.moving = false;
      state.setNear("");
      if (!interior) {
        leaveExplore();
        // Travel, the train and game modes frame from the painted overview:
        // drop the look-around and let the rig smooth the cut.
        if (orbitReset()) rig.blend(HANDOFF_BLEND_SECONDS);
      }
      if (locked && !interior) {
        // Travel owns the live view. Keep its last framing for a damped handoff,
        // including the new world key so landing cannot trigger a camera cut.
        // The look point of whatever travel rendered (ortho or telephoto).
        const reach =
          typeof camera.userData.viewDistance === "number"
            ? camera.userData.viewDistance
            : Math.hypot(...ISLAND_CAMERA_OFFSET);
        camera.getWorldDirection(offset.current);
        follow.current
          .copy(camera.position)
          .addScaledVector(offset.current, reach);
        follow.current.y -= 0.7;
        cameraScene.current.scene = state.scene;
        cameraScene.current.world = state.world;
        if (avatar.current) {
          avatar.current.position.set(runtime.x, 0.18, runtime.z);
          avatar.current.rotation.y = runtime.heading;
        }
      }
      // Workout and ferry: the mode moves runtime; the avatar follows it.
      if (!locked && avatar.current && avatarMode(useGameMode.getState().active?.id)) {
        avatar.current.position.set(runtime.x, 0.18, runtime.z);
        avatar.current.rotation.y = runtime.heading;
      }
      return;
    }
    // Before the HUD reveal (portfolio peek, cinematic) the world lives but
    // the avatar ignores input; the camera follow below keeps running.
    const enabled = gameInputEnabled(useStage.getState());
    if (!enabled) {
      runtime.target = null;
      runtime.path = [];
    }
    let [dx, dz] = state.overlayLocked || !enabled ? [0, 0] : movement(),
      remaining = Infinity;
    if (Math.hypot(dx, dz) > 0.1) {
      runtime.target = null;
      runtime.path = [];
      // Keys are screen-relative in either view: W walks where the camera
      // looks (the village view's turn, the walk view's own yaw).
      [dx, dz] = walkInput(
        dx,
        dz,
        interior
          ? 0
          : orbit.yaw * (1 - viewRuntime.blend) +
              (walkLook.yaw + azimuthOf(ISLAND_CAMERA_OFFSET_V) - PAINTED_HEADING) * viewRuntime.blend,
      );
    } else if (runtime.target) {
      const [tx, tz] = runtime.target,
        distance = Math.hypot(tx - runtime.x, tz - runtime.z);
      if (distance < 0.0001) {
        runtime.x = tx;
        runtime.z = tz;
        runtime.target = runtime.path.shift() ?? null;
      } else {
        remaining = distance;
        dx = (tx - runtime.x) / distance;
        dz = (tz - runtime.z) / distance;
      }
    }
    // Seated: hold the seat; any step or tap stands back up first.
    const seat = playerSeat.seat;
    if (seat) {
      if (Math.hypot(dx, dz) > 0.1) {
        [runtime.x, runtime.z] = playerSeat.stand?.() ?? [seat.x, seat.z];
        playerSeat.seat = null;
      } else {
        runtime.x = seat.x;
        runtime.z = seat.z;
        runtime.heading = seat.face;
      }
      lift.current.seatTop = seat.top;
      lift.current.own = true;
      dx = dz = 0;
    }
    runtime.moving =
      !state.paused &&
      !state.overlayLocked &&
      state.panel === "none" &&
      Math.hypot(dx, dz) > 0.1;
    if (runtime.moving) {
      const step = Math.min(dt * movementSpeed(interior ? 4 : 4.6), remaining),
        px = runtime.x,
        pz = runtime.z;
      if (interior) {
        [runtime.x, runtime.z] = moveInterior(
          state.scene,
          runtime.x,
          runtime.z,
          dx * step,
          dz * step,
        );
      } else
        [runtime.x, runtime.z] = moveWorld(
          runtime.x,
          runtime.z,
          dx * step,
          dz * step,
          state.world,
        );
      if (Math.hypot(runtime.x - px, runtime.z - pz) > 0.0001) footstep();
      runtime.heading = Math.atan2(dx, dz);
    }
    // Stairs and the hill's summit: ease the avatar onto each tread.
    const l = lift.current;
    l.floor = easeFloor(
      l.floor,
      interior
        ? (roomFloor.at?.(runtime.x, runtime.z) ?? roomFloorAt(state.scene, runtime.x, runtime.z))
        : walkHeightAt(runtime.x, runtime.z, state.world),
      dt,
    );
    const sat = stepSeatBlend(dt);
    if (sat === 0) l.own = false;
    let avatarY = 0.18 + l.floor;
    // (A room kit's seat is lifted by its SeatLift instead.)
    if (l.own && sat > 0) avatarY += (sitRootY(l.seatTop) - avatarY) * sat;
    if (avatar.current) {
      avatar.current.position.set(runtime.x, avatarY, runtime.z);
      avatar.current.rotation.y = THREE.MathUtils.damp(
        avatar.current.rotation.y,
        runtime.heading,
        15,
        dt,
      );
    }
    let near = "";
    if (interior) {
      if (
        runtime.z > roomFor(state.scene).doorZ - 1.3 &&
        Math.abs(runtime.x) < 2.2
      )
        near = "exit";
      if (Math.hypot(runtime.x, runtime.z + 2) < 2.5) {
        near =
          (
            {
              boathouse: "race",
              office: "read",
              cognition: "desk",
            } as Record<string, string>
          )[state.scene] ?? "";
      }
      const station = state.scene === "gym" ? gymStationAt(runtime.x, runtime.z) : undefined;
      if (station) near = `gym:${station.id}`;
      if (
        state.scene === "secret" &&
        !state.save.memories.includes(HOOVER_STASH) &&
        Math.hypot(runtime.x - HOOVER.chest[0], runtime.z - HOOVER.chest[1]) < 3
      )
        near = "stash";
    } else {
      near =
        doorsFor(state.world).find(
          (d) => Math.hypot(d.x - runtime.x, d.z - runtime.z) < 1.9,
        )?.id ?? "";
      if (!near) near = landmarkActionAt(runtime.x, runtime.z, state.world);
      if (!near && state.world !== "home") {
        const [gx, gz] = GOLF_SITES[state.world].prompt;
        if (Math.hypot(runtime.x - gx, runtime.z - gz) < 1.9) near = "golf";
      }
      if (
        !near &&
        state.world === "korea" &&
        isNearPhotoBooth(runtime.x, runtime.z)
      )
        near = "photo";
      if (
        !near &&
        state.world === "stanford" &&
        !state.save.memories.includes(HOOVER_KEY) &&
        Math.hypot(runtime.x - HOOVER.key[0], runtime.z - HOOVER.key[1]) < 1.2
      )
        near = "hoover-key";
      if (
        !near &&
        state.world === "stanford" &&
        state.save.memories.includes(HOOVER_KEY) &&
        Math.hypot(runtime.x - HOOVER.door[0], runtime.z - HOOVER.door[1]) < 1.5
      )
        near = "hoover-door";
      if (!near) near = nearbyNpcId(runtime.x, runtime.z);
    }
    state.setNear(state.overlayLocked || !enabled ? "" : near);
    if (!followCamera) return;
    const perspective = camera as THREE.PerspectiveCamera;
    if (interior) {
      // Interiors keep their own telephoto lens.
      if (perspective.isPerspectiveCamera && perspective.fov !== TELEPHOTO_FOV) {
        perspective.fov = TELEPHOTO_FOV;
        perspective.updateProjectionMatrix();
      }
    }
    const mobile = size.width < 700 || size.height < 500;
    const worldZoom = useWorldView.getState().zoom;
    const playerFollow = islandFollow(worldZoom);
    const [centerX, centerZ] = islandCenter(state.world);
    // Talking: frame the villager and the player, a little up-screen of the
    // dialogue box, closer in (eases both ways; none under reduced motion).
    const talk = !interior && talkFocus.active && worldZoom > 1 && !reducedMotion?.matches;
    const [ox, , oz] = ISLAND_CAMERA_OFFSET, talkLift = talk ? 1.6 / Math.hypot(ox, oz) : 0;
    const px = talk ? talkFocus.x + ox * talkLift : runtime.x, pz = talk ? talkFocus.z + oz * talkLift : runtime.z;
    desired.current.set(
      interior
        ? runtime.x * 0.9
        : THREE.MathUtils.lerp(centerX, px * 0.92, playerFollow),
      0,
      interior
        ? runtime.z * 0.9 - 2
        : THREE.MathUtils.lerp(centerZ, pz * 0.92, playerFollow),
    );
    if (!interior) {
      // The overview also frames the rock hanging beneath the island.
      const [shiftX, shiftY, shiftZ] = islandViewShift(state.world);
      const overview = 1 - playerFollow;
      // A screen-down pan: it turns with the look-around.
      desired.current.x += yawX(shiftX, shiftZ, orbit.yaw) * overview;
      desired.current.y += shiftY * overview;
      // Up the hill's stairs the view rises with the player.
      desired.current.y += l.floor * playerFollow;
      desired.current.z += yawZ(shiftX, shiftZ, orbit.yaw) * overview;
    }
    const changedScene =
      cameraScene.current.scene !== state.scene || cameraScene.current.world !== state.world;
    const wholeIsland = !interior && worldZoom === 1;
    if (changedScene || wholeIsland) {
      follow.current.copy(desired.current);
      cameraScene.current.scene = state.scene;
      cameraScene.current.world = state.world;
    }
    follow.current.lerp(desired.current, 1 - Math.exp(-dt * 3));
    if (interior) offset.current.set(15, 21, 25);
    else offset.current.set(...ISLAND_CAMERA_OFFSET);
    const turned = orbitOffset.current;
    if (interior) turned.copy(offset.current);
    else {
      // Village view look-around: J/L turn it; Q/E too unless they have a
      // job here (E uses what is near, Q drops what is carried).
      const lookable =
        enabled && !state.paused && !state.overlayLocked && state.panel === "none";
      const villageView = lookable && useWorldView.getState().view === "diorama";
      const key = villageView
        ? Number(
            held("lookLeft", keys) ||
              (held("lookLeftFree", keys) &&
                !carriedIn(state.world, useActivities.getState().play)),
          ) -
          Number(
            held("lookRight", keys) ||
              (held("lookRightFree", keys) &&
                state.near === "" &&
                !useInteractables.getState().focus),
          )
        : 0;
      stepOrbit(dt, key, !!reducedMotion?.matches);
      // Walk view: drags, the cursor (walk rig) and WALK_LOOK_KEYS (J/L).
      const walkView = lookable && !villageView;
      const walkKey = walkView
        ? Number(WALK_LOOK_KEYS.left.some((k) => keys.has(k))) -
          Number(WALK_LOOK_KEYS.right.some((k) => keys.has(k)))
        : 0;
      const reduced = !!reducedMotion?.matches;
      if (useWorldView.getState().view === "explore") loadWalkRig();
      walkRig.step?.(dt, {
        canvas: gl.domElement,
        world: state.world,
        live: walkView && !state.traveling && viewRuntime.blend === 1,
        moving: runtime.moving,
        reduced,
      });
      stepWalkLook(
        dt,
        walkKey,
        runtime.moving && walkView,
        runtime.heading,
        azimuthOf(offset.current),
        !reduced && !walkRig.locked?.(),
      );
      const [ox, oy, oz] = ISLAND_CAMERA_OFFSET;
      const flat = Math.hypot(ox, oz),
        reach = Math.hypot(flat, oy),
        elevation = Math.atan2(oy, flat) + orbit.pitch,
        scale = (reach * Math.cos(elevation)) / flat;
      turned.set(
        yawX(ox, oz, orbit.yaw) * scale,
        reach * Math.sin(elevation),
        yawZ(ox, oz, orbit.yaw) * scale,
      );
    }
    const fitted = islandZoom(size.width, size.height, state.world);
    const targetZoom = interior
      ? mobile
        ? Math.max(20, Math.min(34, size.width / 12, (size.height - 90) / 11.5))
        : Math.max(26, Math.min(52, size.width / 23, (size.height - 100) / 14))
      : fitted * (talk ? 1.35 : 1);
    const zoom = !interior ? worldZoom : 1;
    const v = views.current;
    // The old orthographic zoom drives the telephoto camera's distance. While
    // a view blend owns the camera, its viewZoom is the mixed one: damp the
    // diorama's own zoom instead.
    const fromZoom =
      !interior && (v.progress > 0 || v.ownsLens) ? v.dioramaZoom : viewZoom(camera);
    // Sitting down eases the view a touch closer.
    const nextZoom =
      changedScene || wholeIsland
        ? targetZoom * zoom
        : THREE.MathUtils.damp(fromZoom, targetZoom * zoom * (1 + 0.1 * sat), 5, dt);
    v.dioramaZoom = nextZoom;
    look.current.set(
      follow.current.x,
      interior ? 0.5 + l.floor * 0.8 : follow.current.y + 0.7,
      follow.current.z,
    );
    if (interior || !perspective.isPerspectiveCamera) {
      aimCamera(camera, look.current, turned, nextZoom, size.height);
      return;
    }
    // --- hub: diorama, explore, or the parametric blend between them ---
    // The walk view's boom collision ships with the lazy walk rig: hold the
    // diorama until it has loaded (a beat after V, the first time).
    const toward = useWorldView.getState().view === "explore" && walkRig.clearBoom ? 1 : 0;
    if (v.handedOff) {
      v.handedOff = false;
      if (toward === 1) {
        // Land on explore directly; the rig smooths the cut from whatever
        // the other controller left on screen.
        v.progress = 1;
        v.resumed = true;
        rig.blend(HANDOFF_BLEND_SECONDS);
      }
    }
    const wasIdle = v.progress === 0;
    v.progress = changedScene
      ? toward
      : stepViewProgress(
          v.progress,
          toward,
          dt,
          reducedMotion?.matches ? VIEW_BLEND_SECONDS_REDUCED : VIEW_BLEND_SECONDS,
        );
    const blend = easeView(v.progress);
    viewRuntime.blend = blend;
    viewRuntime.effective = toward ? "explore" : "diorama";
    if (blend === 0) {
      // Exactly today's diorama camera.
      if (perspective.fov !== TELEPHOTO_FOV) {
        perspective.fov = TELEPHOTO_FOV;
        perspective.updateProjectionMatrix();
      }
      v.ownsLens = false;
      hideFigure(false);
      aimCamera(camera, look.current, turned, nextZoom, size.height);
      return;
    }
    dioramaPose(v.diorama, look.current, turned, nextZoom, size.height);
    const lens = exploreLens(size.width, size.height);
    const reach =
      useWorldView.getState().exploreDistance * lens.distanceScale;
    v.feet.set(px, 0.18 + l.floor, pz);
    const snap = wasIdle || changedScene || v.resumed;
    if (snap) v.focus.copy(v.feet);
    else v.focus.lerp(v.feet, 1 - Math.exp(-dt * 10));
    boomWorld = state.world;
    boomOrigin.x = v.focus.x;
    boomOrigin.z = v.focus.z;
    refreshTreeGrid();
    const baseAzimuth = azimuthOf(offset.current);
    if (snap) {
      // Start where the boom is clear: from a turned village view keep its
      // heading (no swing); after a door, a landing or a handoff, behind the
      // player unless that is inside a wall.
      const preferred =
        wasIdle && !changedScene && !v.resumed
          ? baseAzimuth + orbit.yaw
          : runtime.heading + Math.PI;
      look.current.set(v.focus.x, v.focus.y + EXPLORE_LOOK_HEIGHT, v.focus.z);
      walkLookReset((walkRig.clearAzimuth?.(look.current, preferred, reach, boomBlocked) ?? preferred) - baseAzimuth);
    }
    v.resumed = false;
    const walk = walkOffset.current.set(
      yawX(offset.current.x, offset.current.z, walkLook.yaw),
      offset.current.y,
      yawZ(offset.current.x, offset.current.z, walkLook.yaw),
    );
    const restPitch = EXPLORE_ELEVATION + walkLook.pitch;
    explorePose(v.explore, v.focus, walk, reach, lens.fov);
    // A lane too narrow for the over-the-shoulder shift: centre the look
    // point on the player (eased) so the boom starts in free air.
    const t = v.explore.target;
    const room = !boomBlocked(t.x, t.z, t.y) ? 1 : 0;
    v.shoulder = snap ? room : v.shoulder + (room - v.shoulder) * (1 - Math.exp(-dt * 6));
    if (v.shoulder < 0.999) explorePose(v.explore, v.focus, walk, reach, lens.fov, EXPLORE_ELEVATION, v.shoulder < 0.02 ? 0 : v.shoulder);
    v.pivot.set(v.focus.x, v.focus.y + EXPLORE_LOOK_HEIGHT, v.focus.z);
    walkRig.clearBoom?.(v.safe, v.explore.target, azimuthOf(walk), reach, boomBlocked, restPitch, v.pivot);
    // Whiskers: grinding along a wall (an alley, a doorway) while walking
    // and not turning by hand, ease toward the side with more room.
    // Collapsed (a door or post right behind, standing or walking): swing
    // round to the nearest side that frames the player instead of going
    // first-person; the search runs every sixth frame, the swing every frame.
    v.squeezed = v.safe.distance < 2.5 && runtime.moving ? v.squeezed + dt : 0;
    const collapsed = v.safe.distance < 1.8 && !snap;
    if ((v.squeezed > 0.4 || collapsed) && walkLook.idle > (collapsed ? 0.25 : 1) && !reducedMotion?.matches && !walkRig.locked?.()) {
      if (!collapsed || --v.swingAge <= 0) {
        v.swingAge = 6;
        v.swing = walkRig.whisker?.(collapsed ? v.pivot : v.explore.target, azimuthOf(walk), restPitch, reach, boomBlocked, collapsed) ?? 0;
      }
      walkLook.yaw += v.swing * (collapsed ? 3 : 0.6) * dt;
    } else v.swingAge = 0;
    if (snap) {
      // Only where nothing of the explore pose is on screen yet (blend
      // starting from the diorama, a new scene under the rig's blend).
      v.boomDistance.value = v.safe.distance;
      v.boomElevation.value = v.safe.elevation;
      v.boomDistance.velocity = v.boomElevation.velocity = 0;
    } else {
      // In fast (0.08 s), out slow (0.45 s), from rest: never a cut.
      stepBoomSpring(v.boomDistance, v.safe.distance, dt);
      stepSpring(v.boomElevation, v.safe.elevation, dt, 0.25);
    }
    // The spring may lag outward, never into a wall, and never under the
    // minimum boom.
    if (v.boomDistance.value < BOOM_MIN_DISTANCE) {
      v.boomDistance.value = BOOM_MIN_DISTANCE;
      v.boomDistance.velocity = Math.max(0, v.boomDistance.velocity);
    }
    if (v.boomDistance.value > v.safe.distance) {
      v.boomDistance.value = v.safe.distance;
      v.boomDistance.velocity = Math.min(0, v.boomDistance.velocity);
    }
    // Too close to frame the player: hide them rather than fill the screen
    // with a hat (hysteresis: no flicker at the edge).
    hideFigure(blend > 0.5 && v.boomDistance.value < (v.hidden ? 1.6 : BOOM_HIDE_DISTANCE));
    explorePose(
      v.explore,
      v.focus,
      walk,
      v.boomDistance.value,
      lens.fov,
      v.boomElevation.value,
      v.shoulder,
    );
    mixView(v.mixed, v.diorama, v.explore, blend);
    v.ownsLens = true;
    applyViewPose(perspective, v.mixed, size.height);
    applyQaCamera(perspective);
    if (qaEnabled()) {
      walkCam.yaw = walkLook.yaw;
      walkCam.pitch = walkLook.pitch;
      walkCam.distance = v.boomDistance.value;
      walkCam.safe = v.safe.distance;
      walkCam.elevation = v.boomElevation.value;
      walkCam.hidden = v.hidden;
      walkCam.blend = blend;
    }
  });
  function hideFigure(hide: boolean) {
    const v = views.current;
    if (hide === v.hidden) return;
    v.hidden = hide;
    const figure = avatar.current?.children[0];
    if (figure) figure.visible = !hide;
  }
  /** Another controller (travel, train, a game mode) takes the hub camera:
   * drop the explore blend at once and let the rig smooth the cut. */
  function leaveExplore() {
    const v = views.current;
    if (v.progress === 0 && !v.ownsLens) return;
    v.progress = 0;
    v.ownsLens = false;
    v.handedOff = true;
    hideFigure(false);
    walkLookReset();
    viewRuntime.blend = 0;
    viewRuntime.effective = "diorama";
    const perspective = camera as THREE.PerspectiveCamera;
    if (perspective.isPerspectiveCamera && perspective.fov !== TELEPHOTO_FOV) {
      perspective.fov = TELEPHOTO_FOV;
      perspective.updateProjectionMatrix();
    }
    rig.blend(HANDOFF_BLEND_SECONDS);
  }
  return (
    <group ref={avatar} name="village-player" visible={!locked && !playing}>
      <Character player color={color} hat={hat} scale={0.65} />
    </group>
  );
}

function CourtPavilion() {
  return (
    <group>
      <Box p={[0, 0.15, 0]} s={[6.4, 0.3, 5.2]} c="#9d9474" />
      <Box p={[0, 0.33, 0]} s={[6, 0.08, 4.8]} c="#ad603c" />
      <Ring p={[0, 0.4, 0]} radius={0.8} tube={0.035} c="#f2d79c" />
      {[-2.75, 2.75].map((x) => (
        <Box key={x} p={[x, 0.4, 0]} s={[0.045, 0.02, 4.35]} c="#f2d79c" />
      ))}
      {[-2.15, 0, 2.15].map((z) => (
        <Box key={z} p={[0, 0.4, z]} s={[5.55, 0.02, 0.045]} c="#f2d79c" />
      ))}
      {[-3, 3].flatMap((x) =>
        [-2.5, 2.5].map((z) => (
          <Cylinder
            key={`${x}:${z}`}
            p={[x, 1.45, z]}
            s={[0.1, 2.8, 0.1]}
            c="#426248"
          />
        )),
      )}
      {[-3, 3].map((x) => (
        <Box key={x} p={[x, 1.3, 0]} s={[0.06, 1.4, 4.8]} c="#7e9a72" />
      ))}
      <Box p={[0, 1.9, -2.25]} s={[0.12, 3.6, 0.13]} c="#47644f" />
      <GlazedPanel position={[0, 3.15, -2.12]} size={[1.6, 1, 0.13]} />
      {[-0.8, 0.8].map((x) => (
        <Box key={x} p={[x, 3.15, -2.12]} s={[0.045, 1.04, 0.15]} c="#c3d2dc" />
      ))}
      {[-0.5, 0.5].map((y) => (
        <Box
          key={y}
          p={[0, 3.15 + y, -2.12]}
          s={[1.64, 0.045, 0.15]}
          c="#c3d2dc"
        />
      ))}
      <Box p={[0, 3.14, -2.03]} s={[0.65, 0.48, 0.03]} c="#bc6040" />
      <Ring p={[0, 2.8, -1.7]} radius={0.34} tube={0.04} c="#b65e35" />
      <Ball p={[1.6, 0.65, 0.8]} s={[0.3, 0.3, 0.3]} c="#d78532" />
      <Bench p={[3.8, 0.05, 0.4]} rotation={-Math.PI / 2} />
    </group>
  );
}

const updateTravel = (traveling: boolean) => useGame.setState({ traveling });

export function Hub() {
  const [trainRiding, setTrainRiding] = useState(false);
  // Field selectors only: the save object is replaced on every autosave.
  const hasHooverKey = useGame((s) => s.save.memories.includes(HOOVER_KEY)),
    world = useGame((s) => s.world),
    traveling = useGame((s) => s.traveling),
    quality = useGame((s) => s.quality);
  const active = useWorldActive();
  const skate = doorsInWorld(world).find((door) => door.id === "skate");
  return (
    <group>
      <Landscape world={world} />
      <IslandTerrain world={world} detail={quality === "high"} />
      <IslandUnderside world={world} detail={quality === "high"} />
      <VillageGardens world={world} />
      <RegionalActivities world={world} />
      <Suspense fallback={null}>
        <LandmarkHistory world={world} />
      </Suspense>
      <Environment world={world} />
      {world === "home" && <HomeWorldEnvironment />}
      {world === "korea" && (
        <KoreaWorldEnvironment
          onVisitLandmark={(x, z) => {
            if (!traveling) walkTo(x, z);
          }}
        />
      )}
      <Bulletin
        position={world === "stanford" ? STANFORD_BULLETIN : undefined}
      />
      <Wildlife />
      {world === "stanford" && !hasHooverKey && (
        <group position={[HOOVER.key[0], 0.2, HOOVER.key[1]]}>
          <HooverKey />
        </group>
      )}
      {world === "stanford" && skate && (
        <group
          onPointerDown={(event) => {
            event.stopPropagation();
            const door = doorsInWorld(world).find(
              (entry) => entry.id === "skate",
            )!;
            if (!traveling) walkTo(door.x, door.z);
          }}
        >
          <SkateParkBuilding
            position={[skate.footprint[0], 0, skate.footprint[1]]}
            rotation={skate.rotation}
          />
        </group>
      )}
      {world === "korea" && (
        <>
          <PhotoBooth />
          <PhotoBoothView />
          <Suspense fallback={null}>
            <HanRiverLife />
            <WorkoutYard />
            <FoodMarket />
          </Suspense>
        </>
      )}
      {world !== "korea" && (
        <IslandTrain
          key={world}
          world={world}
          disabled={traveling}
          onRidingChange={setTrainRiding}
        />
      )}
      <WorldTravel
        world={world}
        disabled={trainRiding}
        onTravelChange={updateTravel}
        onArrive={(destination, mode) =>
          useGame.getState().travel(destination, mode)
        }
      />
      <mesh visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.24, WORLD_ELLIPSE.centerZ]}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (!traveling && canStand(e.point.x, e.point.z, world))
            walkTo(e.point.x, e.point.z);
        }}
      >
        <planeGeometry args={[174, 184]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {doorsInWorld(world).map((door) => (
        <group
          key={door.id}
          onPointerDown={(event) => {
            event.stopPropagation();
            if (!traveling) walkTo(door.x, door.z);
          }}
          position={[door.footprint[0], 0, door.footprint[1]]}
          scale={door.scale}
        >
          {door.id === "boathouse" && <House p={[0, 0, 0]} level={3} />}
          {door.id === "office" && <House p={[0, 0, 0]} kind="study" />}
          {door.id === "go" && <GoShell />}
          {door.id === "theater" && (
            <MovieTheaterBuilding p={[0, 0, 0]} korean={world === "korea"} />
          )}
          {door.id === "writing" && <WritingShell p={[0, 0, 0]} />}
          {door.id === "stadium" && <StadiumBuilding />}
          {door.id === "badminton" && <BadmintonPavilion />}
          {door.id === "music" && <BeatLabShell />}
          {door.id === "math" && <MathLabShell />}
          {door.id === "basketball" && (
            <StaticBatch id={`court-pavilion-${world}`}>
              <CourtPavilion />
            </StaticBatch>
          )}
          {door.id === "kappa" && <KappaShell />}
          {door.id === "cognition" && <CognitionShell />}
          {door.id === "kitchen" && <KitchenShell />}
          {door.id === "gym" && <GymShell />}
          {world === "home" && <HomeBuildingArt id={door.id} />}
        </group>
      ))}
      <NpcCrowd />
      <Suspense fallback={null}>
        <OutdoorLife world={world} />
        {world !== "home" && <GolfPavilion key={world} world={world} />}
      </Suspense>
      <Walker locked={trainRiding || traveling} />
      <LabelProjection active={active} />
    </group>
  );
}
