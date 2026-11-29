import { useWorldActive } from "../engine/active";
import { useRef, type RefObject } from "react";
import type { Group } from "three";
import { useFrame } from "@react-three/fiber";
import { Ball, Box, Cylinder } from "./Models";
import { RailCar } from "./IslandTrain";

export function JourneyTrain({
  carsRef,
}: {
  carsRef: RefObject<Group | null>;
}) {
  const phase = useRef(0);
  const worldActive = useWorldActive();
  useFrame((_, delta) => {
    if (!worldActive) return;
    phase.current -= Math.min(delta, 0.05) * 12;
  });
  return (
    <group ref={carsRef}>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0, -i * 4.6]}>
          <RailCar engine={i === 0} phase={phase} />
        </group>
      ))}
    </group>
  );
}

/** The jet's fixed parts (fuselage, nose, door, tail, windows). Nose is +Z;
 * its left (red light) is +X. The ground is 1.2 below the origin. */
export function JetBody() {
  return (
    <>
      <Ball p={[0, 0, 0]} s={[0.65, 0.65, 4]} c="#ece5cf" />
      <Ball p={[0, 0.28, 2.8]} s={[0.52, 0.32, 0.8]} c="#527781" />
      <Box p={[-0.625, 0, -1.7]} s={[0.06, 0.8, 0.65]} c="#526673" />
      <Box p={[0, 0.2, -2.9]} s={[3.5, 0.12, 1]} c="#356a67" />
      <Box p={[0, 0.95, -2.8]} s={[0.18, 1.8, 1.5]} r={[-0.25, 0, 0]} c="#356a67" />
      {[-1, 1].flatMap((side) =>
        [-1.8, -1.1, -0.4, 0.3, 1, 1.7].map((z) => (
          <Box key={`${side}:${z}`} p={[side * 0.61, 0.15, z]} s={[0.08, 0.2, 0.26]} c="#476673" />
        )),
      )}
    </>
  );
}

/** Wing, nacelle (with its dark intake and core) and landing-gear leg
 * geometry, shared by the parked jet and the flying one. */
export const JET = {
  wing: { p: [0, -0.02, -0.2], yaw: -0.12, s: [8.5, 0.15, 1.6] },
  engineX: 2.25,
  engineY: -0.45,
  nose: [0, -0.5, 2.3],
  main: [0.9, -0.12, -0.6],
} as const;
const ROT_Z: [number, number, number] = [Math.PI / 2, 0, 0];
const AXLE: [number, number, number] = [0, 0, Math.PI / 2];

/** One gear leg hanging from its hinge: strut and wheel, wheel bottom on
 * the ground. */
export function GearLeg({ length, width }: { length: number; width: number }) {
  return (
    <>
      <Cylinder p={[0, -length / 2, 0]} s={[0.055, length, 0.055]} c="#d6d4c5" />
      <Cylinder p={[0, -length, 0]} s={[0.16, width, 0.16]} r={AXLE} c="#476673" />
    </>
  );
}

/** Nacelle parts that do not move: intake face and exhaust core. */
export function EngineCore({ x }: { x: number }) {
  return (
    <>
      <Cylinder p={[x, JET.engineY, 0.86]} s={[0.32, 0.02, 0.32]} r={ROT_Z} c="#476673" />
      <Cylinder p={[x, JET.engineY, -0.53]} s={[0.26, 0.85, 0.26]} r={ROT_Z} c="#476673" />
    </>
  );
}

export function PassengerJet() {
  const { wing, engineX, engineY, nose, main } = JET;
  return (
    <group>
      <JetBody />
      <Box p={[...wing.p]} s={[...wing.s]} r={[0, wing.yaw, 0]} c="#d6d4c5" />
      <group position={[...nose]}>
        <GearLeg length={0.54} width={0.18} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Cylinder p={[side * engineX, engineY, 0.05]} s={[0.36, 1.6, 0.36]} r={ROT_Z} c="#657d7b" />
          <EngineCore x={side * engineX} />
          <group position={[side * main[0], main[1], main[2]]}>
            <GearLeg length={0.92} width={0.3} />
          </group>
        </group>
      ))}
    </group>
  );
}

/** Local to the parked aircraft; these stay on the apron during flight. */
export function PassengerStairs() {
  return (
    <group name="passenger-stairs">
      {[0, 1, 2, 3, 4].map((step) => {
        const height = 0.2 + step * 0.13;
        return (
          <Box
            key={step}
            p={[-2.9 + step * 0.48, height / 2 - 1.2, -1.7]}
            s={[0.5, height, 0.8]}
            c="#a9b2b9"
          />
        );
      })}
      {[-2.1, -1.3].map((z) => (
        <Box
          key={z}
          p={[-1.95, 0, z]}
          s={[2.5, 0.07, 0.07]}
          r={[0, 0, 0.25]}
          c="#d3d9dd"
        />
      ))}
    </group>
  );
}
