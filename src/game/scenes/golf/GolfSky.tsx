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
import { apronHeight } from "./GolfHole";

const CLOUDS = 14;
/** Flattened cloud instances lying as valley mist at the far ranges' foot. */
const MIST = 8;
const BIRDS = 7;
const dummy = new THREE.Object3D();
const white = new THREE.Color("#ffffff");

function cloudGeometry() {
  const out: number[] = [];
  // A cumulus: a heaped crown of rounded lobes over a flat base.
  const parts = [
    [0, 0.05, 0, 0.62, 0.5, 0.55],
    [0.55, -0.02, 0.15, 0.5, 0.4, 0.45],
    [-0.6, -0.04, -0.05, 0.5, 0.38, 0.45],
    [0.15, 0.32, -0.12, 0.42, 0.42, 0.4],
    [-0.25, 0.25, 0.25, 0.4, 0.36, 0.36],
    [1.0, -0.1, -0.1, 0.36, 0.28, 0.34],
    [-1.0, -0.12, 0.1, 0.34, 0.26, 0.32],
    [0.4, 0.15, 0.4, 0.34, 0.3, 0.3],
  ];
  for (const [x, y, z, sx, sy, sz] of parts) {
    const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) out.push(a.getX(i) * sx + x, a.getY(i) * sy * (a.getY(i) < 0 ? 0.45 : 1) + y, a.getZ(i) * sz + z);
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

/** A sky dome: horizon (the fog's colour, so the ranges melt into it) to a
 * deeper blue overhead. Inside-out sphere, vertex colours, no fog. */
function SkyDome({ cx, cz }: { cx: number; cz: number }) {
  const geo = useMemo(() => {
    // A hemisphere seen from inside: rings from just below the horizon to a
    // cap vertex overhead, wound to face inward.
    const seg = 48,
      rings = 16;
    const pos: number[] = [];
    for (let j = 0; j <= rings; j++) {
      // Rings crowd toward the horizon, where the colour changes fastest.
      const el = -0.08 + (j / rings) ** 1.8 * (Math.PI / 2 - 0.02 + 0.08);
      for (let i = 0; i <= seg; i++) {
        const az = (i / seg) * Math.PI * 2;
        pos.push(Math.cos(el) * Math.sin(az) * 3200, Math.sin(el) * 3200, Math.cos(el) * Math.cos(az) * 3200);
      }
    }
    const idx: number[] = [];
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i,
          b = a + seg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const last = useMemo(() => ({ hex: -1, t: 0 }), []);
  const horizon = useMemo(() => new THREE.Color(), []),
    zenith = useMemo(() => new THREE.Color(), []),
    c = useMemo(() => new THREE.Color(), []);
  useFrame(({ scene }, dt) => {
    last.t += dt;
    if (last.t < 0.5) return;
    last.t = 0;
    const fog = scene.fog as THREE.Fog | null;
    if (!fog) return;
    const hex = fog.color.getHex();
    if (hex === last.hex) return;
    last.hex = hex;
    // A clear sky: a bright, slightly lifted horizon to a deep blue overhead.
    horizon.copy(fog.color).lerp(WHITE, 0.3);
    zenith.copy(fog.color).lerp(DEEP, 0.94);
    const pos = geo.attributes.position,
      col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = Math.max(0, pos.getY(i) / 3200);
      // A thin pale band at the horizon, then saturated blue quickly.
      c.copy(horizon).lerp(zenith, 1 - Math.exp(-u * 12));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  });
  return (
    <mesh geometry={geo} position={[cx, -60, cz]} renderOrder={-1} frustumCulled={false}>
      <meshBasicMaterial vertexColors fog={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
const DEEP = new THREE.Color("#2a6cd2");
const WHITE = new THREE.Color("#ffffff");

export function GolfSky({ hole, tint, mist }: { hole: Hole; tint: string; mist: string }) {
  const clouds = useRef<THREE.InstancedMesh>(null);
  const mists = useRef<THREE.InstancedMesh>(null);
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
    const ms = mists.current;
    if (!c || !ms) return;
    for (let i = 0; i < CLOUDS; i++) c.setColorAt(i, white);
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
    // Valley mist: a soft band between the near hills and the far ranges
    // (a depth step), with a few banks over a cliff side's drop.
    const b = holeBounds(hole, 0);
    const mx = (b.minX + b.maxX) / 2,
      mz = (b.minZ + b.maxZ) / 2;
    const r0 = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 220;
    const floor = apronHeight(hole);
    const cliff = hole.sides.left === "cliff" ? -1 : hole.sides.right === "cliff" ? 1 : 0;
    // The hole runs toward -Z: its left is -X.
    const mistC = new THREE.Color(mist);
    for (let i = 0; i < MIST; i++) {
      const low = cliff && i < 3;
      const a = low ? cliff * (Math.PI / 2) + (i - 1) * 0.5 : i * 0.9 + 0.5;
      const r = low ? r0 * 0.75 : r0 * (1.62 + (i % 3) * 0.08);
      dummy.position.set(mx + Math.sin(a) * r, floor + (low ? -18 : 14 + (i % 2) * 10), mz - Math.cos(a) * r);
      dummy.rotation.set(0, a + Math.PI / 2, 0);
      const s = low ? 70 : 150 + (i % 3) * 40;
      dummy.scale.set(s * 1.6, s * 0.18, s * 0.8);
      dummy.updateMatrix();
      ms.setMatrixAt(i, dummy.matrix);
      ms.setColorAt(i, mistC);
    }
    ms.instanceMatrix.needsUpdate = true;
    if (ms.instanceColor) ms.instanceColor.needsUpdate = true;
    ms.computeBoundingSphere();
  }, [hole, mist]);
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
        const r = 900 + (i % 3) * 220;
        const drift = Math.sin(t * 0.004 + i) * 60;
        // 14-30 degrees up from the course, and never wider than about 28
        // degrees, so no single cloud becomes a lid across the frame.
        dummy.position.set(cx + Math.sin(a) * r + drift, r * Math.tan(((14 + (i % 4) * 5.3) * Math.PI) / 180), cz - Math.cos(a) * r);
        dummy.rotation.set(0, a, 0);
        const s = Math.min(110 + (i % 5) * 35, r * 0.19);
        dummy.scale.set(s, s * 0.75, s * 0.7);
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
      <SkyDome cx={cx} cz={cz} />
      {/* Mist: lit and fogged like the ranges (the trees' program). */}
      <instancedMesh ref={mists} args={[cg, undefined, MIST]}>
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <instancedMesh ref={clouds} args={[cg, undefined, CLOUDS]} frustumCulled={false}>
        <meshStandardMaterial roughness={1} emissive={tint} emissiveIntensity={0.85} fog={false} />
      </instancedMesh>
      <instancedMesh ref={birds} args={[bg, undefined, BIRDS]} frustumCulled={false}>
        <meshBasicMaterial color="#2c312e" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
