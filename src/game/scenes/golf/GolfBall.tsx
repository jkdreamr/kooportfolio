/**
 * The ball and everything drawn around it (PLAN_GOLF §7.1): the ball
 * (scaled up with distance so it never vanishes), a blob shadow, the
 * tracer, the dotted aim arc with its carry and roll-out rings, the flag
 * moving in the wind, the cup, and on the green the sliding slope arrows.
 * Dots and arrows are instanced basic meshes (toneMapped off), the ball
 * and flag plain standard materials: nothing here links a new program.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL_RADIUS } from "../../core/golf/flight";
import type { HoleField } from "../../core/golf/terrain";

/** Written by GolfApp each frame (no React state). */
export const ballView = {
  x: 0,
  y: 0,
  z: 0,
  visible: true,
  /** Tracer samples (x, y, z), count. */
  trail: new Float32Array(3 * 240),
  trailN: 0,
  /** Aim preview: arc points and ring centres; n = 0 hides. */
  arc: new Float32Array(3 * 160),
  arcN: 0,
  carry: { x: 0, y: 0, z: 0, on: false, amber: false },
  roll: { x: 0, y: 0, z: 0, on: false },
  /** Putt aim line points. */
  /** Wind vector for the flag (m/s). */
  windX: 0,
  windZ: 0,
  camX: 0,
  camY: 0,
  camZ: 0,
  /** Green grid arrows: on when putting. */
  grid: false,
  /** Caddie's read (tutorial): points on the green. */
  read: new Float32Array(3 * 120),
  readN: 0,
};

const dummy = new THREE.Object3D();
const MAX_DOTS = 160;
const RING = 28;

export function GolfBall({ field, pin, tier }: { field: HoleField; pin: readonly [number, number]; tier: string }) {
  const ball = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const trail = useRef<THREE.InstancedMesh>(null);
  const arc = useRef<THREE.InstancedMesh>(null);
  const carryRing = useRef<THREE.InstancedMesh>(null);
  const rollRing = useRef<THREE.InstancedMesh>(null);
  const read = useRef<THREE.InstancedMesh>(null);
  const flag = useRef<THREE.Mesh>(null);
  const pinGroup = useRef<THREE.Group>(null);
  const dot = useMemo(() => new THREE.SphereGeometry(1, 6, 4), []);
  const flagGeo = useMemo(() => {
    // A 10-vertex cloth: two rows of five, both faces (front-side only
    // material: the back face is the same quad wound the other way).
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = i,
        b = i + 1,
        c = i + 5,
        d = i + 6;
      idx.push(a, c, b, b, c, d, a, b, c, b, d, c);
    }
    g.setIndex(idx);
    return g;
  }, []);
  useEffect(
    () => () => {
      dot.dispose();
      flagGeo.dispose();
    },
    [dot, flagGeo],
  );
  const py = field.height(pin[0], pin[1]);
  useFrame(({ clock }) => {
    const v = ballView;
    // Ball: real size up close, never smaller than ~3 px far away.
    const b = ball.current,
      sh = shadow.current;
    if (b && sh) {
      const d = Math.hypot(v.x - v.camX, v.y - v.camY, v.z - v.camZ);
      const s = Math.max(1, d / 26);
      b.visible = v.visible;
      b.position.set(v.x, v.y + BALL_RADIUS * s, v.z);
      b.scale.setScalar(BALL_RADIUS * s);
      const gy = field.height(v.x, v.z);
      sh.visible = v.visible;
      const above = Math.max(0, v.y - gy);
      sh.position.set(v.x, gy + 0.02, v.z);
      const ss = BALL_RADIUS * s * (1.3 + Math.min(2, above * 0.05));
      sh.scale.set(ss, ss, 1);
      (sh.material as THREE.MeshBasicMaterial).opacity = 0.4 / (1 + above * 0.08);
    }
    const t = trail.current;
    if (t) {
      const n = Math.min(MAX_DOTS, v.trailN);
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const d = Math.hypot(v.trail[k] - v.camX, v.trail[k + 1] - v.camY, v.trail[k + 2] - v.camZ);
        dummy.position.set(v.trail[k], v.trail[k + 1] + 0.03, v.trail[k + 2]);
        dummy.scale.setScalar(Math.max(0.035, d * 0.0028) * (0.6 + (0.4 * i) / Math.max(1, n)));
        dummy.updateMatrix();
        t.setMatrixAt(i, dummy.matrix);
      }
      t.count = n;
      t.instanceMatrix.needsUpdate = true;
    }
    const a = arc.current;
    if (a) {
      const n = Math.min(MAX_DOTS, v.arcN);
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const d = Math.hypot(v.arc[k] - v.camX, v.arc[k + 1] - v.camY, v.arc[k + 2] - v.camZ);
        dummy.position.set(v.arc[k], v.arc[k + 1], v.arc[k + 2]);
        dummy.scale.setScalar(Math.max(0.03, d * 0.0035));
        dummy.updateMatrix();
        a.setMatrixAt(i, dummy.matrix);
      }
      a.count = n;
      a.instanceMatrix.needsUpdate = true;
    }
    for (const [mesh, ring, faint] of [
      [carryRing.current, v.carry, false],
      [rollRing.current, v.roll, true],
    ] as const) {
      if (!mesh) continue;
      mesh.visible = ring.on;
      if (!ring.on) continue;
      const d = Math.hypot(ring.x - v.camX, ring.y - v.camY, ring.z - v.camZ);
      const radius = Math.max(1.2, d * 0.02) * (faint ? 0.7 : 1);
      for (let i = 0; i < RING; i++) {
        const ang = (i / RING) * Math.PI * 2;
        const x = ring.x + Math.cos(ang) * radius,
          z = ring.z + Math.sin(ang) * radius;
        dummy.position.set(x, field.height(x, z) + 0.06, z);
        dummy.scale.setScalar(Math.max(0.05, d * 0.003) * (faint ? 0.6 : 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (!faint) (mesh.material as THREE.MeshBasicMaterial).color.copy(v.carry.amber ? AMBER : CARRY);
    }
    const rd = read.current;
    if (rd) {
      const n = Math.min(120, v.readN);
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        dummy.position.set(v.read[k], v.read[k + 1] + 0.02, v.read[k + 2]);
        dummy.scale.setScalar(0.035);
        dummy.updateMatrix();
        rd.setMatrixAt(i, dummy.matrix);
      }
      rd.count = n;
      rd.instanceMatrix.needsUpdate = true;
    }
    // Flag: the cloth streams downwind and ripples with its strength.
    const f = flag.current;
    if (f) {
      const pos = f.geometry.attributes.position as THREE.BufferAttribute;
      const w = Math.hypot(v.windX, v.windZ);
      const dir = Math.atan2(v.windX, v.windZ);
      const ux = w > 0.05 ? Math.sin(dir) : 1,
        uz = w > 0.05 ? Math.cos(dir) : 0;
      const droop = 0.45 * Math.max(0, 1 - w / 6);
      const time = clock.elapsedTime;
      for (let i = 0; i < 5; i++) {
        const u = i / 4;
        const len = u * 0.75;
        const wave = Math.sin(time * (3 + w) - u * 5) * 0.06 * u * (0.4 + w * 0.15);
        const x = ux * len * (1 - droop * 0.5) - uz * wave,
          z = uz * len * (1 - droop * 0.5) + ux * wave;
        const y = 2.1 - droop * u * 0.5;
        pos.setXYZ(i, x, y, z);
        pos.setXYZ(i + 5, x, y - 0.45, z);
      }
      pos.needsUpdate = true;
      f.geometry.computeVertexNormals();
      f.geometry.computeBoundingSphere();
    }
    // Pin and flag read from afar: scaled up with distance (the cup is not).
    const pg = pinGroup.current;
    if (pg) {
      const d = Math.hypot(pin[0] - v.camX, py - v.camY, pin[1] - v.camZ);
      pg.scale.setScalar(Math.max(1, d / 30));
    }
  });
  return (
    <group>
      <mesh ref={ball} castShadow={tier === "high"}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#f8f8f4" roughness={0.35} />
      </mesh>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <circleGeometry args={[1, 16]} />
        <meshBasicMaterial color="#1c2416" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={trail} args={[dot, undefined, MAX_DOTS]} frustumCulled={false}>
        <meshBasicMaterial color="#fff6d8" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={arc} args={[dot, undefined, MAX_DOTS]} frustumCulled={false}>
        <meshBasicMaterial color="#f4fbff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={carryRing} args={[dot, undefined, RING]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={rollRing} args={[dot, undefined, RING]} frustumCulled={false}>
        <meshBasicMaterial color="#cfe9ff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={read} args={[dot, undefined, 120]} frustumCulled={false}>
        <meshBasicMaterial color="#ffd45c" toneMapped={false} />
      </instancedMesh>
      {/* Pin, cup and flag. */}
      <group ref={pinGroup} position={[pin[0], py, pin[1]]}>
        <mesh position={[0, 1.08, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 2.16, 6]} />
          <meshStandardMaterial color="#f2efe6" roughness={0.5} />
        </mesh>
        <mesh ref={flag} geometry={flagGeo} frustumCulled={false}>
          <meshStandardMaterial color="#f0c43c" roughness={0.7} />
        </mesh>
      </group>
      <mesh position={[pin[0], py + 0.006, pin[1]]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.073, 20]} />
        <meshBasicMaterial color="#1a1f17" toneMapped={false} />
      </mesh>
      {/* A white ring round the cup, so the hole reads from the ball. */}
      <mesh position={[pin[0], py + 0.008, pin[1]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.1, 0.16, 24]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
}
const CARRY = new THREE.Color("#ffffff");
const AMBER = new THREE.Color("#ffb53c");
