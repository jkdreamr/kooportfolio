/**
 * The ride between shots: once the ball has come to rest, the golfer hops
 * in a cart that drives (a gentle arc beside the line) to the next ball,
 * with a follow camera; Space/K/tap skips. None for putts, for a ball on
 * or by the green, for short hops, or with reduced motion. Scenery only:
 * the round's state never changes, the ride just lengthens the rest beat.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { surfaceAt } from "../../core/golf/terrain";
import type { Hole } from "../../core/golf/types";
import type { Round } from "../../core/golf/round";
import { sound } from "../../core/sound";

/** How long after the ball rests the ride starts (ms): a beat to read it. */
export const RIDE_DELAY = 700;
/** The seat's top above the cart's floor point, and the driver's offset. */
export const SEAT = { y: 0.83, x: -0.27 };

/** The ride, written each frame by GolfApp and read by the golfer and cart. */
export const ride = { on: false, u: 0, x: 0, y: 0, z: 0, heading: 0, dur: 0, fx: 0, fz: 0, tx: 0, tz: 0, hum: 0 };

/** Length of the ride for the last shot (ms), 0 for none. */
export function rideMs(r: Round, hole: Hole, reduced: boolean) {
  const rec = r.last?.record;
  if (!rec || reduced || rec.input.club === "P") return 0;
  const d = Math.hypot(rec.next.x - rec.from.x, rec.next.z - rec.from.z);
  if (d < 15) return 0;
  const s = surfaceAt(hole, rec.next.x, rec.next.z);
  if (s === "green" || s === "fringe" || s === "cup") return 0;
  return Math.min(4500, Math.max(1800, 1100 + d * 14));
}

/** Cart pose at ride progress u (0..1) from beside the old ball to beside
 * the new one, arcing out to the side so it passes wide of the line. */
export function ridePose(h: (x: number, z: number) => number, fx: number, fz: number, tx: number, tz: number, u: number) {
  let dx = tx - fx,
    dz = tz - fz;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  // Right of the direction of travel.
  const rx = -dz,
    rz = dx;
  const k = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const arc = Math.sin(Math.PI * k) * Math.min(9, d * 0.06);
  const sx = fx + rx * 2.2,
    sz = fz + rz * 2.2;
  const ex = tx + rx * 2.2 - dx * 1.5,
    ez = tz + rz * 2.2 - dz * 1.5;
  ride.x = sx + (ex - sx) * k + rx * arc;
  ride.z = sz + (ez - sz) * k + rz * arc;
  ride.y = h(ride.x, ride.z);
  // Heading follows the arc's tangent.
  const da = Math.cos(Math.PI * k) * Math.PI * Math.min(9, d * 0.06);
  const lx = ex - sx + rx * da,
    lz = ez - sz + rz * da;
  ride.heading = Math.atan2(lx, lz);
  return ride;
}

const BODY = "#f1efe8";
/** A procedural golf cart, +z forward, its floor point at the origin. */
export function GolfCart({ roof }: { roof: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const c = g.current;
    if (!c) return;
    c.visible = ride.on;
    if (!ride.on) {
      ride.hum = 0;
      return;
    }
    c.position.set(ride.x, ride.y, ride.z);
    c.rotation.set(0, ride.heading, 0);
    // A soft electric hum while it rolls (the shared palette, no samples).
    ride.hum -= dt;
    if (ride.hum <= 0 && ride.u > 0.02 && ride.u < 0.95) {
      sound("whoosh", { gain: 0.08 });
      ride.hum = 0.7;
    }
  });
  const w = (x: number, z: number) => (
    <mesh key={`${x}${z}`} position={[x, 0.22, z]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.22, 0.22, 0.16, 10]} />
      <meshStandardMaterial color="#26282a" roughness={0.9} />
    </mesh>
  );
  return (
    <group ref={g} visible={false}>
      {[-0.56, 0.56].map((x) => [-0.78, 0.8].map((z) => w(x, z)))}
      <mesh position={[0, 0.48, 0]}>
        <boxGeometry args={[1.18, 0.32, 2.3]} />
        <meshStandardMaterial color={BODY} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.82, 0.86]}>
        <boxGeometry args={[1.14, 0.42, 0.58]} />
        <meshStandardMaterial color={BODY} roughness={0.6} />
      </mesh>
      {/* Bench seat and back. */}
      <mesh position={[0, 0.75, -0.12]}>
        <boxGeometry args={[1.06, 0.16, 0.56]} />
        <meshStandardMaterial color="#3a3f44" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.08, -0.42]}>
        <boxGeometry args={[1.06, 0.5, 0.1]} />
        <meshStandardMaterial color="#3a3f44" roughness={0.8} />
      </mesh>
      {/* Steering wheel on its column. */}
      <mesh position={[SEAT.x, 1.12, 0.46]} rotation={[-0.9, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.03, 12]} />
        <meshStandardMaterial color="#26282a" roughness={0.6} />
      </mesh>
      {/* Roof on four posts. */}
      {[-0.52, 0.52].map((x) =>
        [-0.46, 0.62].map((z) => (
          <mesh key={`p${x}${z}`} position={[x, 1.45, z]}>
            <cylinderGeometry args={[0.03, 0.03, 1.1, 6]} />
            <meshStandardMaterial color="#c9ccd0" roughness={0.4} />
          </mesh>
        )),
      )}
      <mesh position={[0, 2.03, 0.08]}>
        <boxGeometry args={[1.3, 0.08, 1.7]} />
        <meshStandardMaterial color={roof} roughness={0.7} />
      </mesh>
      {/* The bag strapped on behind. */}
      <mesh position={[0.2, 1.05, -0.92]} rotation={[-0.35, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.85, 8]} />
        <meshStandardMaterial color={roof === "#2f6b3f" ? "#8c2a24" : "#2f4f7a"} roughness={0.7} />
      </mesh>
    </group>
  );
}
