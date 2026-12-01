import { useWorldActive } from "../engine/active";
import { StaticBatch } from "./StaticBatch";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Html } from "@react-three/drei";
import { screenOverlayPosition, screenOverlayStyle } from "./screenOverlay";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { setViewZoom, viewZoom, zoomedOffset } from "../engine/camera";
import { Box, Cylinder, Sign } from "./Models";
import { chamferBoxGeometry } from "./chamferBox";
import { sculptedMaterial } from "./Surface";
import { runtime, useGame } from "../core/store";
import { keys, touch } from "../core/input";
import { railForWorld, railPose } from "../core/islandRail";
import { boxGap, ZONE_REACH } from "../core/world";
import { HOME_SHORE } from "../core/homeIsland";
import { distanceToPolygon } from "../core/coast";
import type { WorldId } from "../core/worlds";
import { travelOptions, WORLD_NAMES } from "../core/travel";
import "./island-train.css";

const TIES = 320;
/** Clear span between Home's lawn and its rail that counts as a cove crossing. */
const TRESTLE_GAP = 3.1;
const RAIL_SEGMENTS = 400;

function CoastalTrack({ world }: { world: WorldId }) {
  const rail = railForWorld(world);
  const ties = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const piers = useRef<THREE.InstancedMesh>(null);
  const braces = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ties.current || !rails.current || !piers.current || !braces.current)
      return;
    const object = new THREE.Object3D();
    for (let i = 0; i < TIES; i++) {
      const p = railPose(i / TIES, 0, world);
      object.position.set(p.x, rail.height - 0.14, p.z);
      object.rotation.set(0, p.heading, 0);
      object.scale.set(2.5, 0.16, 0.32);
      object.updateMatrix();
      ties.current!.setMatrixAt(i, object.matrix);
    }
    for (let i = 0; i < RAIL_SEGMENTS; i++) {
      const p = railPose(i / RAIL_SEGMENTS, 0, world);
      const next = railPose((i + 1) / RAIL_SEGMENTS, 0, world);
      for (let side = 0; side < 2; side++) {
        const offset = side === 0 ? -0.77 : 0.77;
        const ax = p.x + Math.cos(p.heading) * offset;
        const az = p.z - Math.sin(p.heading) * offset;
        if (world !== "korea") {
          const bx = next.x + Math.cos(next.heading) * offset;
          const bz = next.z - Math.sin(next.heading) * offset;
          // Join each actual side rail around the coast's headlands and coves.
          object.position.set((ax + bx) / 2, rail.height, (az + bz) / 2);
          object.rotation.set(0, Math.atan2(bx - ax, bz - az), 0);
          object.scale.set(0.13, 0.16, Math.hypot(bx - ax, bz - az) * 1.02);
        } else {
          object.position.set(ax, rail.height, az);
          object.rotation.set(0, p.heading, 0);
          object.scale.set(0.13, 0.16, 1.65);
        }
        object.updateMatrix();
        rails.current!.setMatrixAt(i * 2 + side, object.matrix);
      }
    }
    for (let i = 0; i < 72; i++) {
      const p = railPose(i / 72, 0, world);
      // Home's trestle stands on the rock ledge a little below Stanford's shelf.
      const depth = world === "home" ? 5 : 4;
      object.position.set(p.x, 1 - depth / 2, p.z);
      object.rotation.set(0, p.heading, 0);
      object.scale.set(1.9, depth, 0.45);
      object.updateMatrix();
      piers.current!.setMatrixAt(i, object.matrix);
    }
    // Where Home's line leaves the cliff to cross a cove, cross-braces turn
    // the row of piers into a timber trestle.
    let braced = 0;
    if (world === "home") {
      const from = new THREE.Vector3(),
        to = new THREE.Vector3();
      for (let i = 0; i < 72; i++) {
        const a = railPose(i / 72, 0, world),
          b = railPose((i + 1) / 72, 0, world);
        if (
          distanceToPolygon(a.x, a.z, HOME_SHORE) < TRESTLE_GAP ||
          distanceToPolygon(b.x, b.z, HOME_SHORE) < TRESTLE_GAP
        )
          continue;
        for (const rising of [true, false]) {
          from.set(a.x, rising ? -3.3 : 0.5, a.z);
          to.set(b.x, rising ? 0.5 : -3.3, b.z);
          object.position.copy(from).add(to).multiplyScalar(0.5);
          object.lookAt(to);
          object.scale.set(0.2, 0.2, from.distanceTo(to));
          object.updateMatrix();
          braces.current!.setMatrixAt(braced++, object.matrix);
        }
      }
    }
    braces.current!.count = braced;
    for (const ref of [ties, rails, piers, braces]) {
      ref.current!.instanceMatrix.needsUpdate = true;
      ref.current!.computeBoundingSphere();
    }
  }, [world, rail]);
  return (
    <group name="coastal-railway">
      <instancedMesh
        ref={ties}
        args={[undefined, undefined, TIES]}
        receiveShadow
      >
        <boxGeometry />
        <meshStandardMaterial color="#72503a" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={rails}
        args={[undefined, undefined, RAIL_SEGMENTS * 2]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#4e6064"
          roughness={0.63}
          metalness={0.2}
        />
      </instancedMesh>
      <instancedMesh
        ref={piers}
        args={[undefined, undefined, 72]}
        receiveShadow
      >
        <boxGeometry />
        <meshStandardMaterial color="#998b73" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={braces} args={[undefined, undefined, 144]}>
        <boxGeometry />
        <meshStandardMaterial color="#7d6648" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}

/** Four spinning wheels per car as three instanced draws (tyre, hub,
 * spoke) instead of twelve meshes: same parts, sizes and colours. */
const WHEEL_SPOTS = [-1.25, 1.25].flatMap((z) => [-1, 1].map((x) => [x, z] as const));
const wheelCylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
const wheelSpoke = chamferBoxGeometry(0.2);
const wheelMaterial = sculptedMaterial({ color: "#ffffff" });
const WHEEL_PARTS = [
  { geometry: wheelCylinder, s: [0.48, 0.22, 0.48], dx: 0, c: "#29373b" },
  { geometry: wheelCylinder, s: [0.3, 0.07, 0.3], dx: 0.13, c: "#b69450" },
  { geometry: wheelSpoke, s: [0.05, 0.55, 0.09], dx: 0.18, c: "#dbc489", box: true },
] as const;
const wheelM = new THREE.Matrix4(),
  wheelSpin = new THREE.Matrix4(),
  wheelLocal = new THREE.Matrix4(),
  wheelQ = new THREE.Quaternion(),
  wheelE = new THREE.Euler(),
  wheelV = new THREE.Vector3(),
  wheelS = new THREE.Vector3();
function writeWheels(meshes: (THREE.InstancedMesh | null)[], phase: number) {
  wheelSpin.makeRotationX(phase);
  // Plain loops: this runs per car per frame while the train moves.
  for (let k = 0; k < WHEEL_PARTS.length; k++) {
    const part = WHEEL_PARTS[k],
      mesh = meshes[k];
    if (!mesh) continue;
    for (let i = 0; i < WHEEL_SPOTS.length; i++) {
      const [x, z] = WHEEL_SPOTS[i];
      wheelE.set(0, 0, "box" in part ? 0 : Math.PI / 2);
      wheelLocal.compose(
        wheelV.set(x * part.dx, 0, 0),
        wheelQ.setFromEuler(wheelE),
        wheelS.set(part.s[0], part.s[1], part.s[2]),
      );
      wheelM.makeTranslation(x * 0.96, 0.45, z).multiply(wheelSpin).multiply(wheelLocal);
      mesh.setMatrixAt(i, wheelM);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

function Wheels({ phase }: { phase: React.RefObject<number> }) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const worldActive = useWorldActive();
  const last = useRef(Number.NaN);
  useLayoutEffect(() => {
    const color = new THREE.Color();
    WHEEL_PARTS.forEach((part, k) => {
      const mesh = meshes.current[k];
      if (!mesh) return;
      for (let i = 0; i < WHEEL_SPOTS.length; i++) mesh.setColorAt(i, color.set(part.c));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
    writeWheels(meshes.current, phase.current ?? 0);
    meshes.current.forEach((mesh) => mesh?.computeBoundingSphere());
  }, [phase]);
  useFrame(() => {
    if (!worldActive) return;
    const p = phase.current ?? 0;
    if (p === last.current) return;
    last.current = p;
    writeWheels(meshes.current, p);
  });
  return (
    <group userData={{ noBake: true }}>
      {WHEEL_PARTS.map((part, k) => (
        <instancedMesh
          key={k}
          ref={(mesh) => void (meshes.current[k] = mesh)}
          args={[part.geometry, wheelMaterial, WHEEL_SPOTS.length]}
          castShadow
          receiveShadow
          dispose={null}
        />
      ))}
    </group>
  );
}

export function RailCar({
  engine = false,
  phase,
}: {
  engine?: boolean;
  phase: React.RefObject<number>;
}) {
  return (
    <StaticBatch id={engine ? "rail-engine" : "rail-coach"} moving>
      <group>
        <Wheels phase={phase} />
        <Box p={[0, 0.75, 0]} s={[2.1, 0.3, 3.9]} c="#263c44" />
        {engine ? (
          <>
            <Cylinder
              p={[0, 1.45, 0.65]}
              s={[0.75, 2.4, 0.75]}
              r={[Math.PI / 2, 0, 0]}
              c="#31586a"
            />
            {[-0.2, 1.4].map((z) => (
              <Cylinder
                key={z}
                p={[0, 1.45, z]}
                s={[0.79, 0.12, 0.79]}
                r={[Math.PI / 2, 0, 0]}
                c="#c5a05a"
              />
            ))}
            <Cylinder p={[0, 2.3, 1.25]} s={[0.24, 0.9, 0.24]} c="#293b42" />
            <Cylinder p={[0, 2.77, 1.25]} s={[0.36, 0.15, 0.36]} c="#b8964d" />
            <Box p={[0, 1.55, -1.15]} s={[2, 1.6, 1.3]} c="#31586a" />
            <Box p={[0, 2.1, -0.47]} s={[1.5, 0.62, 0.04]} c="#b6d4c7" />
            {[-1, 1].map((side) => (
              <Box
                key={side}
                p={[side * 1.02, 2.03, -1.12]}
                s={[0.04, 0.72, 0.8]}
                c="#bdd5cc"
              />
            ))}
            <Box p={[0, 2.5, -1.15]} s={[2.45, 0.28, 1.8]} c="#b65b3f" />
            <Cylinder
              p={[0, 1.6, 1.9]}
              s={[0.23, 0.12, 0.23]}
              r={[Math.PI / 2, 0, 0]}
              c="#ffe3a0"
            />
            <Box p={[0, 0.73, 2.1]} s={[2.3, 0.24, 0.55]} c="#af593e" />
          </>
        ) : (
          <>
            <Box p={[0, 1.05, 0]} s={[1.9, 0.55, 3.5]} c="#31586a" />
            {[-1, 1].flatMap((side) =>
              [-1.4, 1.4].map((z) => (
                <Box
                  key={`${side}:${z}`}
                  p={[side * 0.88, 1.95, z]}
                  s={[0.13, 1.5, 0.13]}
                  c="#c4a465"
                />
              )),
            )}
            {[-0.85, 0.85].map((z) => (
              <Box key={z} p={[0, 1.44, z]} s={[1.6, 0.24, 0.62]} c="#bc693e" />
            ))}
            <Box p={[0, 2.75, 0]} s={[2.35, 0.32, 4.05]} c="#b65b3f" />
            <Box p={[0, 2.94, 0]} s={[1.6, 0.15, 3.9]} c="#c9734c" />
          </>
        )}
        <Box p={[0, 0.66, -2.15]} s={[0.18, 0.14, 0.65]} c="#59645c" />
      </group>
    </StaticBatch>
  );
}

/** Stop the player where they stand (no queued walk, no held keys). */
function halt() {
  keys.clear();
  touch.x = touch.z = 0;
  runtime.target = null;
  runtime.path = [];
  runtime.moving = false;
}

export function IslandTrain({
  world,
  onRidingChange,
  disabled = false,
}: {
  world: WorldId;
  onRidingChange?: (riding: boolean) => void;
  disabled?: boolean;
}) {
  const rail = railForWorld(world);
  // The platform deck (core/world's solid): the station answers along it.
  const platform = useMemo(() => [rail.station[0] - 4.7, rail.station[1], 6.2, 2.25], [rail]);
  const [riding, setRiding] = useState(false);
  const travelRequest = useGame((s) => s.travelRequest);
  const [near, setNear] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const hidden = useGame((s) => s.paused || s.panel !== "none") || disabled;
  const coaches = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const turns = useRef(0);
  const gl = useThree((s) => s.gl);
  const portal = useMemo(
    () => ({ current: gl.domElement.parentElement! }),
    [gl],
  );
  const cameraTarget = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const exitRef = useRef<HTMLButtonElement>(null);
  const boardRef = useRef<HTMLButtonElement>(null);
  // Ground clicks before or during the ride must not become a walk after.
  const ride = useCallback((on: boolean) => {
    halt();
    setRiding(on);
  }, []);
  const leave = useCallback(() => ride(false), [ride]);
  useEffect(() => {
    if (travelRequest && riding) leave();
  }, [travelRequest, riding, leave]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    onRidingChange?.(riding);
    if (riding) exitRef.current?.focus();
    else boardRef.current?.focus();
    return () => {
      onRidingChange?.(false);
    };
  }, [riding, onRidingChange]);
  useEffect(() => {
    if (!riding) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      leave();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [riding, leave]);
  const worldActive = useWorldActive();
  useFrame(({ camera, size }, delta) => {
    if (!worldActive) return;
    if (hidden || !runtime.active) return;
    const dt = Math.min(delta, 0.05);
    if (!reducedMotion || riding) {
      turns.current += dt / rail.lapSeconds;
      phase.current -= dt * 7.5;
    }
    coaches.current?.children.forEach((car, i) => {
      const pose = railPose(turns.current, i * rail.coachTurns, world);
      car.position.set(pose.x, rail.height, pose.z);
      car.rotation.y = pose.heading;
    });
    // Anywhere along the platform (core/world's deck solid), not one spot.
    const isNear =
      boxGap(runtime.x, runtime.z, platform) < ZONE_REACH + 0.6 ||
      Math.hypot(runtime.x - rail.station[0], runtime.z - rail.station[1]) < 5;
    if (isNear !== near) setNear(isNear);
    if (riding) {
      const p = railPose(turns.current, rail.coachTurns, world);
      look.set(p.x, 1.5, p.z);
      const zoom = THREE.MathUtils.damp(viewZoom(camera), 21, 4, dt);
      cameraTarget.set(20, 24.5, 28);
      zoomedOffset(camera, cameraTarget, zoom, size.height).add(look);
      camera.position.lerp(cameraTarget, 1 - Math.exp(-dt * 3));
      camera.lookAt(look);
      setViewZoom(camera, zoom, size.height);
    }
  });
  return (
    <group>
      <StaticBatch id={`rail-track-${world}`}>
        <CoastalTrack world={world} />
      </StaticBatch>
      <group ref={coaches} visible={!disabled}>
        {[0, 1, 2].map((i) => {
          const pose = railPose(0, i * rail.coachTurns, world);
          return (
            <group
              key={i}
              position={[pose.x, rail.height, pose.z]}
              rotation={[0, pose.heading, 0]}
            >
              <RailCar engine={i === 0} phase={phase} />
            </group>
          );
        })}
      </group>
      <StaticBatch id={`rail-station-${world}`}>
        <group position={[rail.station[0] - 4.2, 0, rail.station[1]]}>
          <Box p={[-0.5, 0.6, 0]} s={[12.4, 0.5, 4.5]} c="#9c7952" />
          {/* Three steps up from the street (core/walkFloors treads them). */}
          {[0.68, 0.51, 0.34].map((top, i) => (
            <Box key={top} p={[6.05 + i * 0.7, top / 2, 0]} s={[0.7, top, 4]} c={i % 2 ? "#a88d66" : "#b39a72"} />
          ))}
          {[-5, -1, 3].flatMap((x) =>
            [-1.6, 1.6].map((z) => (
              <Box
                key={`${x}:${z}`}
                p={[x, -0.7, z]}
                s={[0.3, 2.2, 0.3]}
                c="#6b543e"
              />
            )),
          )}
          {[-3.4, 1.8].map((x) => (
            <Box key={x} p={[x, 2, -1.7]} s={[0.22, 3, 0.22]} c="#674f39" />
          ))}
          <Sign text="ISLAND RAIL" p={[-0.8, 3.3, -1.7]} size={[4.9, 0.8]} />
          <Box p={[-0.8, 3.85, -1.7]} s={[5.9, 0.2, 1.3]} c="#b75a3e" />
          {/* The bench (core/seatPlaces seats three on it): seat top 0.7
              above the deck like a park bench, back to the sign. */}
          <Box p={[-0.8, 1.49, -1.15]} s={[3.8, 0.12, 0.6]} c="#76513a" />
          <Box p={[-0.8, 1.9, -1.42]} s={[3.8, 0.4, 0.1]} c="#76513a" />
          {[-2.4, 0.8].map((x) => (
            <group key={x}>
              <Box p={[x, 1.14, -1.15]} s={[0.14, 0.58, 0.5]} c="#576454" />
              <Box p={[x, 1.8, -1.42]} s={[0.12, 0.6, 0.11]} c="#576454" />
            </group>
          ))}
        </group>
      </StaticBatch>
      {!hidden && (near || riding) && (
        <Html
          fullscreen
          calculatePosition={screenOverlayPosition}
          onOcclude={() => undefined}
          portal={portal}
          zIndexRange={[25, 0]}
          style={screenOverlayStyle}
        >
          <section
            className="island-rail-controls"
            aria-label="Island train"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <strong>{riding ? "Island rail" : "Station"}</strong>
            {riding ? (
              <button ref={exitRef} onClick={leave}>
                Return to station
              </button>
            ) : (
              <div className="island-rail-actions">
                {travelOptions(world, "station").map((option) => (
                  <button
                    key={option.mode}
                    aria-label={`Train to ${WORLD_NAMES[option.destination]}`}
                    onClick={() => useGame.setState({ travelRequest: option })}
                  >
                    <span className="rail-full-label">
                      Train to {WORLD_NAMES[option.destination]}
                    </span>
                    <span className="rail-compact-label">Train</span>
                  </button>
                ))}
                <button
                  ref={boardRef}
                  onClick={() => ride(true)}
                  aria-label="Ride island loop"
                >
                  <span className="rail-full-label">Island loop</span>
                  <span className="rail-compact-label">Loop</span>
                </button>
              </div>
            )}
          </section>
        </Html>
      )}
    </group>
  );
}
