/**
 * Sky life over a hole: a few big soft clouds drifting high up and a small
 * flock of birds wheeling over the course. Instanced basic meshes (a
 * program the rooms already link); nothing casts or receives shadows.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { holeBounds } from "../../core/golf/terrain";
import type { Hole } from "../../core/golf/types";

const CLOUDS = 14;
const BIRDS = 7;
const dummy = new THREE.Object3D();
const white = new THREE.Color("#ffffff");

function cloudGeometry() {
  const out: number[] = [];
  const parts = [
    [0, 0, 0, 1, 0.42, 0.7],
    [0.7, -0.05, 0.2, 0.7, 0.32, 0.55],
    [-0.75, -0.06, -0.1, 0.65, 0.3, 0.5],
    [0.2, 0.18, -0.25, 0.55, 0.34, 0.45],
    [-0.3, 0.1, 0.35, 0.5, 0.28, 0.4],
  ];
  for (const [x, y, z, sx, sy, sz] of parts) {
    const g = new THREE.IcosahedronGeometry(1, 2).toNonIndexed();
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) out.push(a.getX(i) * sx + x, Math.max(a.getY(i) * sy + y, y - sy * 0.35), a.getZ(i) * sz + z);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}
function birdGeometry() {
  const g = new THREE.BufferGeometry();
  // Two wings, both faces.
  const p = [0, 0, 0, -0.5, 0.12, -0.12, -0.12, 0, 0.1, 0, 0, 0, 0.12, 0, 0.1, 0.5, 0.12, -0.12];
  const both = [...p];
  for (let i = 0; i < p.length; i += 9) both.push(p[i], p[i + 1], p[i + 2], p[i + 6], p[i + 7], p[i + 8], p[i + 3], p[i + 4], p[i + 5]);
  g.setAttribute("position", new THREE.Float32BufferAttribute(both, 3));
  return g;
}

export function GolfSky({ hole, tint }: { hole: Hole; tint: string }) {
  const clouds = useRef<THREE.InstancedMesh>(null);
  const birds = useRef<THREE.InstancedMesh>(null);
  const cg = useMemo(cloudGeometry, []);
  const bg = useMemo(birdGeometry, []);
  useEffect(
    () => () => {
      cg.dispose();
      bg.dispose();
    },
    [cg, bg],
  );
  // Instance colours from the start: the same program as every instanced tree.
  useLayoutEffect(() => {
    const c = clouds.current;
    if (!c) return;
    for (let i = 0; i < CLOUDS; i++) c.setColorAt(i, white);
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
  }, []);
  const b = holeBounds(hole, 0);
  const cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const c = clouds.current;
    if (c) {
      for (let i = 0; i < CLOUDS; i++) {
        const a = i * 2.4 + 0.3;
        // Cumulus banked over the hills round the horizon, drifting slowly.
        const r = 820 + (i % 3) * 160;
        const drift = Math.sin(t * 0.004 + i) * 60;
        dummy.position.set(cx + Math.sin(a) * r + drift, 210 + (i % 4) * 40, cz - Math.cos(a) * r);
        dummy.rotation.set(0, a, 0);
        const s = 90 + (i % 5) * 30;
        dummy.scale.set(s, s * 0.8, s * 0.75);
        dummy.updateMatrix();
        c.setMatrixAt(i, dummy.matrix);
      }
      c.instanceMatrix.needsUpdate = true;
    }
    const f = birds.current;
    if (f) {
      for (let i = 0; i < BIRDS; i++) {
        const a = t * 0.12 + i * 0.35;
        const r = 60 + (i % 3) * 6;
        const x = cx + Math.sin(a) * r * 1.6 + Math.sin(i * 7.1) * 6,
          z = cz - Math.cos(a) * r + Math.cos(i * 3.3) * 6;
        dummy.position.set(x, 38 + Math.sin(t * 0.5 + i) * 3 + (i % 2) * 4, z);
        dummy.rotation.set(0, a + Math.PI / 2, 0);
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + i * 1.7));
        dummy.scale.set(1.5, 1.5 * flap, 1.5);
        dummy.updateMatrix();
        f.setMatrixAt(i, dummy.matrix);
      }
      f.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group>
      <instancedMesh ref={clouds} args={[cg, undefined, CLOUDS]} frustumCulled={false}>
        <meshStandardMaterial roughness={1} emissive={tint} emissiveIntensity={0.55} />
      </instancedMesh>
      <instancedMesh ref={birds} args={[bg, undefined, BIRDS]} frustumCulled={false}>
        <meshBasicMaterial color="#2c312e" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
