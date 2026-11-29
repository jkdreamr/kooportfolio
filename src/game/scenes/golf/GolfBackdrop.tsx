/**
 * The world around a hole (PLAN_GOLF §7.1): three vertex-coloured ridge
 * rings, each paler and bluer with distance (aerial perspective), and one
 * batch of far landmarks as generic silhouettes (no real course, no logos).
 * The Foothills: rolling golden foothills with oak-dark folds, a sandstone
 * tower and red roofs in the valley. Pine
 * Terraces: forested granite ranges, a pagoda and temple halls on the near
 * ridge, a slim tower on the middle one.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sculptedMaterial } from "../../world/Surface";
import { StaticBatch } from "../../world/StaticBatch";
import { Box, Cone, Cylinder, Ball } from "../../world/Models";
import { holeBounds } from "../../core/golf/terrain";
import type { CourseId, Hole } from "../../core/golf/types";
import { apronHeight } from "./GolfHole";

type Layer = { r: number; base: number; amp: number; sharp: number; freq: number; seed: number; low: string; high: string; fold: string; haze: number };
const HAZE: Record<CourseId, string> = { stanford: "#cbd8de", korea: "#bccbd4" };
const LAYERS: Record<CourseId, Layer[]> = {
  stanford: [
    { r: 1, base: 16, amp: 48, sharp: 0.15, freq: 3, seed: 0.2, low: "#b9a462", high: "#d2bd7c", fold: "#5f7a3e", haze: 0.06 },
    { r: 1.7, base: 45, amp: 80, sharp: 0.3, freq: 4, seed: 1.7, low: "#8f9a6a", high: "#a7a983", fold: "#6c7f58", haze: 0.4 },
    { r: 2.5, base: 90, amp: 130, sharp: 0.35, freq: 5, seed: 3.1, low: "#9eaab0", high: "#aab6bc", fold: "#97a3a6", haze: 0.7 },
  ],
  korea: [
    { r: 1, base: 18, amp: 38, sharp: 0.3, freq: 4, seed: 1.3, low: "#4a7a43", high: "#5e8a4c", fold: "#355f34", haze: 0.12 },
    { r: 1.75, base: 70, amp: 120, sharp: 0.55, freq: 5, seed: 2.6, low: "#4f7a5a", high: "#6e8e78", fold: "#3f6449", haze: 0.3 },
    { r: 2.7, base: 110, amp: 190, sharp: 0.8, freq: 6, seed: 4.4, low: "#7d919c", high: "#a3b1b8", fold: "#8799a2", haze: 0.6 },
  ],
};

/** Ridge height at bearing a: layered sines with sharpened (ridged) peaks. */
function ridge(L: Layer, a: number) {
  const s = L.seed;
  // Whole-number frequencies only: the ring closes without a seam.
  const f = L.freq;
  const n =
    0.5 +
    0.3 * Math.sin(a * Math.round(f * 0.5) + s) +
    0.22 * Math.sin(a * Math.round(f * 1.3) + s * 2.1) +
    0.12 * Math.sin(a * Math.round(f * 3.1) + s * 0.7);
  const peak = 1 - Math.abs(Math.sin(a * Math.round(f * 0.9) * 0.5 + s * 1.9));
  return Math.max(0, n + L.sharp * (peak * peak - 0.3));
}
function ridgeY(L: Layer, a: number, u: number, floor: number) {
  const crest = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5);
  const fall = u > 0.72 ? Math.max(0, 1 - (u - 0.72) * 2) : 1;
  return floor + (L.base + L.amp * ridge(L, a)) * crest * fall;
}

function ridgeGeometry(course: CourseId, L: Layer, cx: number, cz: number, r0: number, floor: number) {
  const seg = 160,
    rows = 7;
  const pos: number[] = [],
    colors: number[] = [];
  const c = new THREE.Color(),
    tmp = new THREE.Color(),
    haze = new THREE.Color(HAZE[course]);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      const r = r0 * L.r * (1 + u * 0.55);
      const y = ridgeY(L, a, u, floor);
      pos.push(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r);
      const h = (y - floor) / (L.base + L.amp);
      c.set(L.low).lerp(tmp.set(L.high), Math.min(1, h * 1.1));
      // Darker folds (wooded gullies) running down the slopes.
      const fold = Math.sin(a * 41 + L.seed * 5) * 0.6 + Math.sin(a * 17 - j * 0.8) * 0.4;
      if (fold > 0.35) c.lerp(tmp.set(L.fold), 0.55 * Math.min(1, (fold - 0.35) * 3));
      // Paler with distance and toward the foot (haze settles low).
      c.lerp(haze, Math.min(0.9, L.haze + (1 - h) * 0.12));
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
  // On the ground of a layer at a bearing and ring position (u < 0: on the apron).
  const at = (layer: number, bearing: number, u: number): [number, number, number] => {
    const L = LAYERS[course][layer];
    const dist = r * L.r * (1 + Math.max(u, -0.3) * 0.55);
    return [cx + Math.sin(bearing) * dist, (u > 0 ? ridgeY(L, bearing, u, floor) : floor) - 0.5, cz - Math.cos(bearing) * dist];
  };
  if (course === "stanford") {
    const tower = at(0, 0.9, -0.08);
    return (
      <>
        <group position={tower}>
          <Box p={[0, 22, 0]} s={[9, 44, 9]} c="#ddc8a0" />
          <Box p={[0, 46, 0]} s={[10.5, 4, 10.5]} c="#d2b98e" />
          <Cone p={[0, 52, 0]} s={[7, 9, 7]} c="#b5553c" />
          {[-30, -15, 16, 34, 52].map((x, i) => (
            <group key={x} position={[x, 0, (i % 2) * 14 - 8]}>
              <Box p={[0, 5, 0]} s={[16, 10, 11]} c="#e6d6b3" />
              <Box p={[0, 11.5, 0]} s={[17.5, 3, 12.5]} c="#b85a3e" />
            </group>
          ))}
        </group>
      </>
    );
  }
  const pagoda = at(0, 0.7, 0.62);
  const halls = at(0, 0.82, 0.6);
  const towerHill = at(1, -0.62, 0.62);
  return (
    <>
      {/* A five-roof pagoda on the near ridge, with its temple halls. */}
      <group position={pagoda}>
        <Box p={[0, 1.5, 0]} s={[14, 3, 14]} c="#a7a197" />
        {[0, 1, 2, 3, 4].map((k) => {
          const w = 12 - k * 1.8;
          return (
            <group key={k} position={[0, 6 + k * 7, 0]}>
              <Box p={[0, 0, 0]} s={[w * 0.6, 5.5, w * 0.6]} c="#9b4a33" />
              <Box p={[0, 3.2, 0]} s={[w * 1.05, 1, w * 1.05]} c="#4c5055" />
            </group>
          );
        })}
        <Cylinder p={[0, 43, 0]} s={[0.5, 6, 0.5]} c="#c9a54a" />
      </group>
      <group position={halls} rotation={[0, 0.4, 0]}>
        {[0, 22].map((x) => (
          <group key={x} position={[x, 0, x * 0.3]}>
            <Box p={[0, 1.5, 0]} s={[22, 3, 12]} c="#a7a197" />
            <Box p={[0, 6, 0]} s={[18, 6, 8]} c="#8f3e2c" />
            <Box p={[0, 10, 0]} s={[26, 1.4, 14]} c="#454a50" />
            <Box p={[0, 12, 0]} s={[18, 2, 8]} c="#4c5157" />
          </group>
        ))}
      </group>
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
  const r0 = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 330;
  const floor = apronHeight(hole);
  const material = useMemo(() => sculptedMaterial({ vertexColors: true, roughness: 1 }, "ground"), []);
  const geos = useMemo(() => LAYERS[course].map((L) => ridgeGeometry(course, L, cx, cz, r0, floor)), [course, cx, cz, r0, floor]);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={material} />
      ))}
      <StaticBatch id={`golf-bd-${course}`}>
        <Landmarks course={course} cx={cx} cz={cz} r={r0} floor={floor} />
      </StaticBatch>
    </group>
  );
}
