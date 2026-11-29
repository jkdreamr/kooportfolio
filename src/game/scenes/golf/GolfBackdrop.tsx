/**
 * The world around a hole (PLAN_GOLF §7.1): one vertex-coloured ridge ring
 * and one batch of far landmarks, as generic silhouettes (no real course,
 * no logos). The Foothills: golden hills with oak patches, a radio dish on
 * the ridge, a sandstone tower and red roofs far off. Pine Terraces:
 * forested granite peaks, a pagoda, a slim tower on a hill, and the
 * floodlight masts that light the course at night.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sculptedMaterial } from "../../world/Surface";
import { StaticBatch } from "../../world/StaticBatch";
import { Box, Cone, Cylinder, Ball } from "../../world/Models";
import { holeBounds } from "../../core/golf/terrain";
import type { CourseId, Hole } from "../../core/golf/types";
import { apronHeight } from "./GolfHole";

const RIDGE: Record<CourseId, { low: string; high: string; patch: string; peak: string; base: number; amp: number }> = {
  stanford: { low: "#b39a5c", high: "#c9b273", patch: "#5f7040", peak: "#a89564", base: 26, amp: 46 },
  korea: { low: "#3f5d3a", high: "#4c6b42", patch: "#2f4a2e", peak: "#8d8b82", base: 60, amp: 110 },
};

/** Height of the ridge ring at bearing `a` and ring position u (0 inner, 1 outer). */
function ridgeY(course: CourseId, a: number, u: number, floor: number) {
  const R = RIDGE[course];
  const n =
    0.55 +
    0.3 * Math.sin(a * 3 + (course === "korea" ? 1.3 : 0.2)) +
    0.2 * Math.sin(a * 7 + 2.1) +
    0.12 * Math.sin(a * 13 + 0.7) +
    0.06 * Math.sin(a * 29);
  const crest = Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5);
  const fall = u > 0.75 ? 1 - (u - 0.75) * 1.6 : 1;
  return floor + (R.base + R.amp * n) * crest * fall;
}

/** Far ranges, paler with distance (aerial perspective). */
const FAR: Record<CourseId, { low: string; high: string; patch: string; peak: string; base: number; amp: number }> = {
  stanford: { low: "#a9a888", high: "#a5aea0", patch: "#8e9a7c", peak: "#b4bcb6", base: 60, amp: 90 },
  korea: { low: "#4f6658", high: "#5e7468", patch: "#465c50", peak: "#9aa19e", base: 150, amp: 230 },
};

function ridgeGeometry(course: CourseId, cx: number, cz: number, r0: number, floor: number, far = false) {
  const R = far ? FAR[course] : RIDGE[course];
  const seg = 120,
    rows = 7;
  const pos: number[] = [],
    colors: number[] = [];
  const c = new THREE.Color(),
    tmp = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    // Ridge height: a few octaves round the ring.
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      const r = r0 + u * r0 * 0.9;
      // Rises from the apron to the crest, then falls away behind it.
      const crest = Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5);
      const fall = u > 0.75 ? 1 - (u - 0.75) * 1.6 : 1;
      const y = far ? floor + (R.base + R.amp * (0.5 + 0.3 * Math.sin(a * 2 + 0.9) + 0.25 * Math.sin(a * 5.3 + 1.7) + 0.15 * Math.abs(Math.sin(a * 11.1)))) * crest * fall : ridgeY(course, a, u, floor);
      pos.push(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r);
      const k = y > floor + (R.base + R.amp) * 0.75 ? 1 : 0;
      c.set(R.low).lerp(tmp.set(R.high), crest * 0.6);
      if (Math.sin(a * 23 + j * 2.3) + Math.sin(a * 7.7 - j) * 0.6 > 0.45 && k === 0) c.lerp(tmp.set(R.patch), 0.8);
      if (k) c.lerp(tmp.set(R.peak), 0.6);
      colors.push(c.r, c.g, c.b);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j,
        b = (i + 1) * (rows + 1) + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function Landmarks({ course, cx, cz, r, floor }: { course: CourseId; cx: number; cz: number; r: number; floor: number }) {
  // Positions on the ring, by bearing from the hole's centre.
  // On the ground at a bearing and ring position (u < 0: on the apron).
  const at = (bearing: number, u: number): [number, number, number] => {
    const dist = r * (1 + Math.max(u, -0.3) * 0.9);
    return [cx + Math.sin(bearing) * dist, (u > 0 ? ridgeY(course, bearing, u, floor) : floor) - 1, cz - Math.cos(bearing) * dist];
  };
  if (course === "stanford") {
    const dish = at(-0.55, 0.5);
    const tower = at(0.9, -0.06);
    return (
      <>
        {/* The radio dish on the ridge: a tilted bowl on a frame. */}
        <group position={dish} rotation={[0, 0.6, 0]} scale={0.6}>
          <Cylinder p={[0, 7, 0]} s={[2.2, 14, 2.2]} c="#d9d6cc" />
          <Cylinder p={[0, 19, 0]} s={[26, 1.6, 26]} r={[0.7, 0, 0]} c="#e7e4da" />
          <Cylinder p={[0, 21, 6]} s={[0.8, 9, 0.8]} r={[0.7, 0, 0]} c="#cfccc2" />
        </group>
        {/* A sandstone tower and red roofs in the valley. */}
        <group position={tower}>
          <Box p={[0, 22, 0]} s={[9, 44, 9]} c="#d9c39b" />
          <Box p={[0, 46, 0]} s={[10.5, 4, 10.5]} c="#cfb68a" />
          <Cone p={[0, 52, 0]} s={[7, 9, 7]} c="#b5533c" />
          {[-30, -15, 16, 34, 52].map((x, i) => (
            <group key={x} position={[x, 0, (i % 2) * 14 - 8]}>
              <Box p={[0, 5, 0]} s={[16, 10, 11]} c="#e3d2ad" />
              <Box p={[0, 11.5, 0]} s={[17.5, 3, 12.5]} r={[0, 0, 0]} c="#b85a3e" />
            </group>
          ))}
        </group>
      </>
    );
  }
  const pagoda = at(0.75, -0.08);
  const towerHill = at(-0.35, 0.45);
  return (
    <>
      {/* A five-roof pagoda on the slope. */}
      <group position={pagoda}>
        {[0, 1, 2, 3, 4].map((k) => {
          const w = 12 - k * 1.8;
          return (
            <group key={k} position={[0, 4 + k * 7, 0]}>
              <Box p={[0, 0, 0]} s={[w * 0.62, 5.5, w * 0.62]} c="#8e4a36" />
              <Box p={[0, 3.2, 0]} s={[w, 1, w]} c="#4c4f52" />
            </group>
          );
        })}
        <Cylinder p={[0, 41, 0]} s={[0.5, 6, 0.5]} c="#c9a54a" />
      </group>
      {/* A slim tower on its hill. */}
      <group position={towerHill}>
        <Cylinder p={[0, 30, 0]} s={[3.2, 60, 3.2]} c="#e6e6e2" />
        <Cylinder p={[0, 62, 0]} s={[11, 5, 11]} c="#d8d8d4" />
        <Cylinder p={[0, 76, 0]} s={[1.2, 24, 1.2]} c="#e8e2dc" />
        <Ball p={[0, 89, 0]} s={[1.6, 1.6, 1.6]} c="#d96b4c" />
      </group>
    </>
  );
}

export function GolfBackdrop({ course, hole }: { course: CourseId; hole: Hole }) {
  const b = holeBounds(hole, 0);
  const cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2;
  const r0 = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 220;
  const floor = apronHeight(hole);
  const material = useMemo(() => sculptedMaterial({ vertexColors: true, roughness: 1 }, "ground"), []);
  const geo = useMemo(() => ridgeGeometry(course, cx, cz, r0, floor), [course, cx, cz, r0, floor]);
  const farGeo = useMemo(() => ridgeGeometry(course, cx, cz, r0 * 1.95, floor, true), [course, cx, cz, r0, floor]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => farGeo.dispose(), [farGeo]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <group>
      <mesh geometry={geo} material={material} />
      <mesh geometry={farGeo} material={material} />
      <StaticBatch id={`golf-bd-${course}`}>
        <Landmarks course={course} cx={cx} cz={cz} r={r0} floor={floor} />
      </StaticBatch>
    </group>
  );
}
