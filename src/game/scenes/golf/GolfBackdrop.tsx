/**
 * The world around a hole (PLAN_GOLF §7.1): three vertex-coloured ridge
 * rings, each paler and bluer with distance (aerial perspective), and one
 * batch of far landmarks as generic silhouettes (no real course, no logos).
 * The Foothills: rolling golden foothills with oak-dark folds, a sandstone
 * tower and red roofs in the valley. Pine
 * Terraces: forested granite ranges, a pagoda and temple halls on the near
 * ridge, a slim tower on the middle one.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sculptedMaterial } from "../../world/Surface";
import { StaticBatch } from "../../world/StaticBatch";
import { Box, Cone, Cylinder, Ball } from "../../world/Models";
import { holeBounds } from "../../core/golf/terrain";
import type { CourseId, Hole } from "../../core/golf/types";
import { apronHeight } from "./GolfHole";

type Layer = { r: number; base: number; amp: number; sharp: number; freq: number; seed: number; low: string; high: string; fold: string; haze: number; trees: number; tree: string };
const HAZE: Record<CourseId, string> = { stanford: "#c3d3df", korea: "#bccbd4" };
const LAYERS: Record<CourseId, Layer[]> = {
  // Northern California: green-gold foothills with dark oak savanna in the
  // folds, a second fold of hills, then the blue-grey coast range.
  stanford: [
    { r: 1, base: 14, amp: 46, sharp: 0.1, freq: 3, seed: 0.2, low: "#93a447", high: "#c7b257", fold: "#4d6a2f", haze: 0.02, trees: 420, tree: "#3b5a2b" },
    { r: 1.45, base: 34, amp: 70, sharp: 0.2, freq: 4, seed: 1.7, low: "#a7a656", high: "#c2b466", fold: "#5b7340", haze: 0.22, trees: 320, tree: "#435c33" },
    { r: 1.9, base: 110, amp: 160, sharp: 0.5, freq: 5, seed: 3.1, low: "#4a6584", high: "#5f7a99", fold: "#425c7a", haze: 0.12, trees: 0, tree: "#425c7a" },
  ],
  korea: [
    { r: 1, base: 18, amp: 38, sharp: 0.3, freq: 4, seed: 1.3, low: "#4a7a43", high: "#5e8a4c", fold: "#355f34", haze: 0.1, trees: 1300, tree: "#24472a" },
    { r: 1.5, base: 70, amp: 120, sharp: 0.55, freq: 5, seed: 2.6, low: "#41694c", high: "#5a7d63", fold: "#2f5139", haze: 0.18, trees: 1100, tree: "#264832" },
    { r: 2.1, base: 110, amp: 190, sharp: 0.8, freq: 6, seed: 4.4, low: "#7d919c", high: "#a3b1b8", fold: "#7a8d98", haze: 0.45, trees: 0, tree: "#7a8d98" },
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
  // Rolling knolls on the near slopes, so the foot of a range isn't a ramp.
  const knoll = (0.5 + 0.5 * Math.sin(a * Math.round(L.freq * 7) + u * 5 + L.seed * 3)) * (1 - crest) * 0.18;
  return floor + (L.base + L.amp * ridge(L, a)) * crest * fall + L.amp * knoll * (u > 0.05 ? 1 : 0);
}

/** Light on a slope at bearing a: the side of each ridge facing the sun is
 * lit, the far side in shade (aerial shading the haze can't flatten). */
function slopeLight(L: Layer, a: number, u: number, r: number) {
  const da = 0.004;
  const dy = (ridgeY(L, a + da, u, 0) - ridgeY(L, a - da, u, 0)) / (2 * da * r);
  return THREE.MathUtils.clamp(dy * 3.2, -0.32, 0.22);
}

function ridgeGeometry(course: CourseId, L: Layer, cx: number, cz: number, r0: number, floor: number) {
  const seg = 220,
    rows = 11;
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
      // Darker folds (wooded gullies) running down the slopes, and blotches
      // of woodland between them.
      const fold = Math.sin(a * 41 + L.seed * 5) * 0.6 + Math.sin(a * 17 - j * 0.8) * 0.4;
      if (fold > 0.35) c.lerp(tmp.set(L.fold), 0.6 * Math.min(1, (fold - 0.35) * 3));
      const wood = Math.sin(a * 73 + j * 1.7 + L.seed) * Math.sin(a * 29 - j * 0.9);
      if (wood > 0.3) c.lerp(tmp.set(L.fold), 0.45 * Math.min(1, (wood - 0.3) * 2.5));
      c.multiplyScalar(1 + slopeLight(L, a, u, r));
      // Paler with distance and toward the foot (haze settles low).
      c.lerp(haze, Math.min(0.9, L.haze + (1 - h) * 0.1));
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

/** Trees dotted over the near ranges: oak savanna clumps in the gullies
 * (The Foothills), dense conifer texture (Pine Terraces). One instanced
 * low-poly mesh, coloured per layer with its haze. */
function RidgeTrees({ course, cx, cz, r0, floor }: { course: CourseId; cx: number; cz: number; r0: number; floor: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => (course === "korea" ? new THREE.OctahedronGeometry(1, 0).scale(1, 1.7, 1) : new THREE.IcosahedronGeometry(1, 0).scale(1, 0.8, 1)), [course]);
  useEffect(() => () => geo.dispose(), [geo]);
  const total = LAYERS[course].reduce((n, L) => n + L.trees, 0);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    const c = new THREE.Color(),
      haze = new THREE.Color(HAZE[course]);
    let n = 0,
      k = 1;
    const rnd = () => {
      k = (k * 16807) % 2147483647;
      return k / 2147483647;
    };
    for (const L of LAYERS[course]) {
      for (let t = 0; t < L.trees; t++) {
        // Clumps: a seed bearing, then a few trees close round it.
        const a = rnd() * Math.PI * 2;
        // On the face toward the course (a tree on a hidden back slope floats).
        const u = 0.1 + rnd() * 0.35;
        // Woodland comes in clumps: a few crowns shoulder to shoulder.
        const clump = course === "korea" ? 5 + Math.floor(rnd() * 6) : 3 + Math.floor(rnd() * 5);
        for (let q = 0; q < clump && n < total * 3 && t < L.trees; q++, t++) {
          const aa = a + (rnd() - 0.5) * (course === "korea" ? 0.005 : 0.01) * clump,
            uu = Math.min(0.48, Math.max(0.06, u + (rnd() - 0.5) * 0.06));
          const r = r0 * L.r * (1 + uu * 0.55);
          const y = ridgeY(L, aa, uu, floor);
          // Gum and oak clumps in the gullies; pines everywhere on the slopes.
          const fold = Math.sin(aa * 41 + L.seed * 5) * 0.6 + Math.sin(aa * 17 - uu * 7 * 0.8) * 0.4;
          if (course === "stanford" && fold < 0.1 && rnd() < 0.7) continue;
          const sz = (course === "korea" ? 4.2 : 7) * L.r * (0.7 + rnd() * 0.6);
          m.position.set(cx + Math.sin(aa) * r, y - sz * (course === "korea" ? 0.5 : 0.55), cz - Math.cos(aa) * r);
          m.rotation.set(0, rnd() * 6.3, 0);
          m.scale.set(sz, sz * (0.9 + rnd() * 0.3), sz);
          m.updateMatrix();
          mesh.setMatrixAt(n, m.matrix);
          c.set(L.tree).offsetHSL(0, 0, (rnd() - 0.5) * 0.06).lerp(haze, L.haze * 0.45);
          mesh.setColorAt(n++, c);
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [course, cx, cz, r0, floor, total]);
  return (
    <instancedMesh key={course} ref={ref} args={[geo, undefined, Math.max(1, total * 3)]}>
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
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
  const r0 = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 220;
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
      <RidgeTrees course={course} cx={cx} cz={cz} r0={r0} floor={floor} />
      <StaticBatch id={`golf-bd-${course}`}>
        <Landmarks course={course} cx={cx} cz={cz} r={r0} floor={floor} />
      </StaticBatch>
    </group>
  );
}
