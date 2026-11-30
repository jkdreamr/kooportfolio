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
import type { Tier } from "../../../stage/contract";
import { PALETTES } from "./GolfHole";
import { SUN } from "./compose";
import { keepInstanceTargets, keepTargets, unfogGeometry, unfogInstances, useFogColour } from "./aerial";
import { apronHeight } from "./GolfHole";

export type Layer = { r: number; base: number; amp: number; sharp: number; freq: number; seed: number; low: string; high: string; fold: string; haze: number; trees: number; tree: string; ghost?: boolean; granite?: boolean };
export const HAZE: Record<CourseId, string> = { stanford: "#c3d3df", korea: "#bccbd4" };
export const LAYERS: Record<CourseId, Layer[]> = {
  // Northern California: green-gold foothills with dark oak savanna in the
  // folds, a second fold of hills, then the blue-grey coast range.
  stanford: [
    { r: 1, base: 14, amp: 46, sharp: 0.1, freq: 3, seed: 0.2, low: "#93a447", high: "#c7b257", fold: "#4d6a2f", haze: 0.02, trees: 420, tree: "#3b5a2b" },
    { r: 1.45, base: 34, amp: 70, sharp: 0.2, freq: 4, seed: 1.7, low: "#a7a656", high: "#c2b466", fold: "#5b7340", haze: 0.22, trees: 320, tree: "#435c33" },
    { r: 1.9, base: 110, amp: 160, sharp: 0.5, freq: 5, seed: 3.1, low: "#3f5f86", high: "#6f8db0", fold: "#2f4a6c", haze: 0.12, trees: 0, tree: "#2f4a6c" },
    // A paler range behind the coast range: one more step of depth.
    { r: 2.5, base: 150, amp: 170, sharp: 0.6, freq: 4, seed: 5.3, low: "#9db4cc", high: "#9db4cc", fold: "#93abc4", haze: 0.55, trees: 0, tree: "#9db4cc", ghost: true },
  ],
  korea: [
    { r: 1, base: 18, amp: 38, sharp: 0.3, freq: 4, seed: 1.3, low: "#4a7a43", high: "#5e8a4c", fold: "#355f34", haze: 0.1, trees: 1300, tree: "#24472a" },
    { r: 1.5, base: 70, amp: 120, sharp: 0.55, freq: 5, seed: 2.6, low: "#41694c", high: "#5a7d63", fold: "#2f5139", haze: 0.18, trees: 1100, tree: "#2b4f36" },
    // Blue granite ranges: bare pale faces on the sunlit peaks.
    { r: 2.1, base: 110, amp: 190, sharp: 0.8, freq: 6, seed: 4.4, low: "#5d7691", high: "#8a9db3", fold: "#4c6480", haze: 0.28, trees: 0, tree: "#4c6480", granite: true },
    { r: 2.7, base: 160, amp: 200, sharp: 0.7, freq: 5, seed: 6.1, low: "#aab9c6", high: "#aab9c6", fold: "#a2b2c0", haze: 0.5, trees: 0, tree: "#aab9c6", ghost: true },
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
export function ridgeY(L: Layer, a: number, u: number, floor: number) {
  const crest = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5);
  const fall = u > 0.72 ? Math.max(0, 1 - (u - 0.72) * 2) : 1;
  // Rolling knolls on the near slopes, so the foot of a range isn't a ramp.
  const knoll = (0.5 + 0.5 * Math.sin(a * Math.round(L.freq * 7) + u * 5 + L.seed * 3)) * (1 - crest) * 0.18;
  // Mountain ranges: spur ridges running down the flanks and a broken
  // ridgeline (whole-number frequencies: the ring still closes).
  const sp = Math.sin(a * Math.round(L.freq * 9) + L.seed);
  const spur = L.sharp >= 0.5 ? L.amp * (0.07 * sp * sp * (1 - crest * 0.5) + 0.03 * Math.sin(a * Math.round(L.freq * 11))) * crest * fall : 0;
  return floor + (L.base + L.amp * ridge(L, a)) * crest * fall + spur + L.amp * knoll * (u > 0.05 ? 1 : 0);
}

/** Light on a slope at bearing a: the side of each ridge facing the sun is
 * lit, the far side in shade (aerial shading the haze can't flatten). */
function slopeLight(L: Layer, a: number, u: number, r: number) {
  const da = 0.004;
  const dy = (ridgeY(L, a + da, u, 0) - ridgeY(L, a - da, u, 0)) / (2 * da * r);
  return L.sharp >= 0.5 ? THREE.MathUtils.clamp(dy * 4.5, -0.36, 0.26) : THREE.MathUtils.clamp(dy * 3.2, -0.32, 0.22);
}

const HINT = { mow: "#7fbf4f", stripe: "#69a940", sand: "#efe3c4" };
/** Colour of a ridge ring at bearing a, ring position u and height y. */
function ridgeColor(course: CourseId, L: Layer, a: number, u: number, y: number, floor: number, r: number, out: THREE.Color) {
  const h = Math.max(0, (y - floor) / (L.base + L.amp));
  const ju = u * 11;
  out.set(L.low).lerp(tmp.set(L.high), Math.min(1, h * 1.1));
  // Darker folds (wooded gullies) running down the slopes, and blotches
  // of woodland between them.
  const fold = Math.sin(a * 41 + L.seed * 5) * 0.6 + Math.sin(a * 17 - ju * 0.8) * 0.4;
  if (fold > 0.35) out.lerp(tmp.set(L.fold), 0.6 * Math.min(1, (fold - 0.35) * 3));
  const light = slopeLight(L, a, Math.max(0, u), r);
  const wood = Math.sin(a * 73 + ju * 1.7 + L.seed) * Math.sin(a * 29 - ju * 0.9);
  // On the mountain ranges, conifer-dark woods only on the shaded flanks.
  if (wood > 0.3 && (L.sharp < 0.5 || light < 0)) out.lerp(tmp.set(L.fold), 0.45 * Math.min(1, (wood - 0.3) * 2.5));
  // Granite: pale bare rock on the sunlit faces of the high peaks.
  if (L.granite && h > 0.55 && light > 0) out.lerp(tmp.set("#cfd3d6"), 0.5 * Math.min(1, (h - 0.55) * 4) * Math.min(1, light * 8));
  out.multiplyScalar(1 + light);
  // Paler with distance and toward the foot (haze settles low).
  const foot = L.sharp >= 0.5 && course === "stanford" ? (1 - Math.min(1, h)) ** 2 * 0.5 : (1 - h) * 0.1;
  out.lerp(hazeC.set(HAZE[course]), Math.min(0.9, L.haze + foot));
  return out;
}
const tmp = new THREE.Color(),
  hazeC = new THREE.Color();

/** One ring of hills. Layer 0 starts with apron rows (u < 0) that roll up
 * out of the apron's colour, so there is no seam where the ring begins. */
function ridgeGeometry(course: CourseId, L: Layer, li: number, cx: number, cz: number, r0: number, floor: number, apron: string, tier: Tier) {
  const big = L.sharp >= 0.5 && !L.ghost && course === "stanford";
  const seg = L.ghost ? 220 : big ? (tier === "high" ? 320 : tier === "medium" ? 260 : 220) : 220;
  const rows = L.ghost ? 2 : big ? (tier === "high" ? 18 : tier === "medium" ? 14 : 11) : 11;
  const lead = li === 0 ? 3 : 0;
  const pos: number[] = [],
    colors: number[] = [];
  const c = new THREE.Color(),
    ap = new THREE.Color(apron);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    for (let j = -lead; j <= rows; j++) {
      // Ghost ranges: a strip from the crest's foot to its top only.
      const u = L.ghost ? 0.35 + (j / rows) * 0.4 : j < 0 ? (j / lead) * 0.25 : j / rows;
      const r = r0 * L.r * (1 + u * 0.55);
      let y: number;
      if (u < 0) {
        // The apron rolls up 0-4 m toward the first slope.
        const k = 1 + u / 0.25;
        y = floor + k * k * (2 + 2 * Math.sin(a * 7 + L.seed));
      } else y = ridgeY(L, a, u, floor);
      if (L.ghost && j === 0) y = floor + L.base * 0.4;
      pos.push(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r);
      ridgeColor(course, L, a, u, y, floor, r, c);
      if (li === 0 && u <= 0.12) {
        // Out of the apron's straw into the slope's colour.
        c.lerp(ap, THREE.MathUtils.smoothstep(-u, -0.1, 0.22));
        // Neighbouring holes: a striped mown strip and a bunker fleck.
        for (const [b0, w] of [
          [1.9, 0.09],
          [4.4, 0.07],
        ] as const) {
          const da = Math.abs(Math.atan2(Math.sin(a - b0 - L.seed), Math.cos(a - b0 - L.seed)));
          if (da < w && u > -0.2 && u < 0.08) c.set(i % 2 ? HINT.mow : HINT.stripe).lerp(hazeC.set(HAZE[course]), 0.12);
          if (da < w * 0.25 && u > -0.12 && u < -0.02) c.set(HINT.sand);
        }
      }
      colors.push(c.r, c.g, c.b);
    }
  }
  const cols = rows + lead + 1;
  const idx: number[] = [];
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j,
        b = (i + 1) * cols + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A valley oak for the far hillsides: a short trunk under a wide, low
 * three-lobe dome (about 200 triangles), base at y = 0, height 1. */
function savannaOak() {
  const out: number[] = [];
  const add = (g: THREE.BufferGeometry, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const n = g.index ? g.toNonIndexed() : g;
    const a = n.attributes.position;
    for (let i = 0; i < a.count; i++) out.push(a.getX(i) * sx + x, a.getY(i) * sy + y, a.getZ(i) * sz + z);
    if (n !== g) n.dispose();
    g.dispose();
  };
  add(new THREE.CylinderGeometry(0.6, 1, 1, 6, 1, true), 0.07, 0.42, 0.07, 0, 0.21, 0);
  for (const [x, y, z, s] of [
    [0, 0.62, 0, 1],
    [0.32, 0.55, 0.12, 0.72],
    [-0.3, 0.56, -0.1, 0.74],
  ])
    add(new THREE.IcosahedronGeometry(1, 1), 0.5 * s, 0.38 * s, 0.46 * s, x, y, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}
/** Hillside oaks per near layer and tier (trees; each draws a crown, a sun
 * cap and a ground shadow above low). */
export const RIDGE_OAKS: Record<Tier, readonly [number, number]> = { high: [150, 110], medium: [90, 66], low: [45, 33] };

/** Trees dotted over the near ranges: valley oaks standing on their own
 * shadows (The Foothills), dense conifer texture (Pine Terraces). Instanced
 * on the trees' own program, coloured per layer with its haze. */
function RidgeTrees({ course, cx, cz, r0, floor, tier }: { course: CourseId; cx: number; cz: number; r0: number; floor: number; tier: Tier }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shade = useRef<THREE.InstancedMesh>(null);
  const korea = course === "korea";
  const geo = useMemo(() => (korea ? new THREE.OctahedronGeometry(1, 0).scale(1, 1.7, 1) : savannaOak()), [korea]);
  const disc = useMemo(() => new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), []);
  const fogSt = useFogColour((fog) => {
    for (const m of [ref.current, shade.current]) if (m) unfogInstances(m, fog);
  });
  useEffect(
    () => () => {
      geo.dispose();
      disc.dispose();
    },
    [geo, disc],
  );
  const extras = tier !== "low";
  const oaks = RIDGE_OAKS[tier];
  const total = korea ? LAYERS.korea.reduce((n, L) => n + L.trees, 0) * 2 : (oaks[0] + oaks[1]) * 2;
  useLayoutEffect(() => {
    const mesh = ref.current,
      sh = shade.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    const c = new THREE.Color(),
      haze = new THREE.Color(HAZE[course]);
    const up = new THREE.Vector3(0, 1, 0),
      nrm = new THREE.Vector3();
    let n = 0,
      ns = 0,
      k = 1;
    const rnd = () => {
      k = (k * 16807) % 2147483647;
      return k / 2147483647;
    };
    const at = (L: Layer, a: number, u: number) => {
      const r = r0 * L.r * (1 + u * 0.55);
      return { r, x: cx + Math.sin(a) * r, y: ridgeY(L, a, u, floor), z: cz - Math.cos(a) * r };
    };
    LAYERS[course].forEach((L, li) => {
      if (!L.trees) return;
      if (korea) {
        for (let t = 0; t < L.trees; ) {
          // Clumps: a seed bearing, then a few trees close round it.
          const a = rnd() * Math.PI * 2;
          const u = 0.1 + rnd() * 0.35;
          const clump = 5 + Math.floor(rnd() * 6);
          for (let q = 0; q < clump && t < L.trees; q++, t++) {
            const aa = a + (rnd() - 0.5) * 0.005 * clump,
              uu = Math.min(0.48, Math.max(0.06, u + (rnd() - 0.5) * 0.06));
            const p = at(L, aa, uu);
            const sz = 4.2 * L.r * (0.62 + rnd() * 0.76);
            m.position.set(p.x, p.y - sz * 0.5, p.z);
            m.rotation.set(0, rnd() * 6.3, 0);
            m.scale.set(sz, sz * (0.9 + rnd() * 0.3), sz);
            m.updateMatrix();
            mesh.setMatrixAt(n, m.matrix);
            c.set(L.tree).offsetHSL(0, 0, (rnd() - 0.5) * 0.06).lerp(haze, L.haze * 0.45);
            mesh.setColorAt(n++, c);
            if (li === 0 && extras) {
              // A lit cap on the sun side of the near conifers.
              m.position.set(p.x + SUN[0] * sz * 0.22, p.y - sz * 0.32, p.z + SUN[1] * sz * 0.22);
              m.scale.multiplyScalar(0.78);
              m.updateMatrix();
              mesh.setMatrixAt(n, m.matrix);
              c.multiplyScalar(1.35);
              mesh.setColorAt(n++, c);
            }
          }
        }
        return;
      }
      // Valley oaks: singles and small groups with gaps between crowns,
      // over half in the folds, the rest scattered on the open slopes.
      const want = oaks[li] ?? 0;
      for (let t = 0, tries = 0; t < want && tries < want * 20; tries++) {
        const a = rnd() * Math.PI * 2;
        const u = 0.08 + rnd() * 0.36;
        const fold = Math.sin(a * 41 + L.seed * 5) * 0.6 + Math.sin(a * 17 - u * 11 * 0.8) * 0.4;
        if (t < want * 0.55 ? fold < 0.2 : rnd() < 0.3) continue;
        const group = rnd() < 0.45 ? 1 : 2 + Math.floor(rnd() * 3);
        let ga = a,
          gu = u;
        for (let q = 0; q < group && t < want; q++, t++) {
          const sz = (8 + rnd() * 6) * L.r;
          const p = at(L, ga, gu);
          const lean = rnd() * 6.3;
          // Crown on the slope, never sunk into it.
          m.position.set(p.x, p.y - sz * 0.08, p.z);
          m.rotation.set(0, lean, 0);
          m.scale.set(sz * 1.3, sz, sz * 1.3);
          m.updateMatrix();
          mesh.setMatrixAt(n, m.matrix);
          c.set("#3f5c2c").offsetHSL(0, 0, (rnd() - 0.5) * 0.05).lerp(haze, L.haze * 0.5);
          mesh.setColorAt(n++, c);
          if (extras && sh) {
            // The sun cap: same dome, smaller, raised toward the sun.
            m.position.set(p.x + SUN[0] * sz * 0.22, p.y + sz * 0.06, p.z + SUN[1] * sz * 0.22);
            m.scale.set(sz * 1.3 * 0.8, sz * 0.82, sz * 1.3 * 0.8);
            m.updateMatrix();
            mesh.setMatrixAt(n, m.matrix);
            c.set("#6a8a3e").offsetHSL(0, 0, (rnd() - 0.5) * 0.04).lerp(haze, L.haze * 0.5);
            mesh.setColorAt(n++, c);
            // Its shadow on the slope, down-sun, in the slope's colour.
            const sx = p.x - SUN[0] * sz * 0.6,
              sz2 = p.z - SUN[1] * sz * 0.6;
            const sa = Math.atan2(sx - cx, -(sz2 - cz));
            const su = (Math.hypot(sx - cx, sz2 - cz) / (r0 * L.r) - 1) / 0.55;
            const sy = ridgeY(L, sa, su, floor);
            const e = 0.01;
            const dr = (ridgeY(L, sa, su + e, floor) - ridgeY(L, sa, su - e, floor)) / (2 * e * r0 * L.r * 0.55);
            nrm.set(-Math.sin(sa) * dr, 1, Math.cos(sa) * dr).normalize();
            m.position.set(sx, sy + 0.4, sz2);
            m.quaternion.setFromUnitVectors(up, nrm);
            m.scale.set(sz * 0.95, 1, sz * 0.7);
            m.updateMatrix();
            sh.setMatrixAt(ns, m.matrix);
            ridgeColor(course, L, sa, su, sy, floor, r0 * L.r * (1 + su * 0.55), c).multiplyScalar(0.72);
            sh.setColorAt(ns++, c);
            m.rotation.set(0, 0, 0);
          }
          // The next of the group a crown-width or so away (never touching).
          ga += ((sz * 1.3 * (0.9 + rnd() * 0.7) * 2) / p.r) * (rnd() < 0.5 ? 1 : -1);
          gu = Math.min(0.46, Math.max(0.06, gu + (rnd() - 0.5) * 0.03));
        }
      }
    });
    mesh.count = n;
    if (sh && !ns) sh.setColorAt(0, c);
    for (const x of [mesh, sh]) {
      if (!x) continue;
      if (x === sh) x.count = ns;
      x.instanceMatrix.needsUpdate = true;
      if (x.instanceColor) x.instanceColor.needsUpdate = true;
      x.computeBoundingSphere();
      keepInstanceTargets(x, cx, floor + 10, cz);
    }
    fogSt.current.hex = -1;
    fogSt.current.t = 1;
  }, [course, korea, cx, cz, r0, floor, oaks, extras, fogSt]);
  return (
    <>
      <instancedMesh key={`${course}${tier}`} ref={ref} args={[geo, undefined, Math.max(1, total)]}>
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      {!korea && extras && (
        <instancedMesh key={`s${tier}`} ref={shade} args={[disc, undefined, oaks[0] + oaks[1]]}>
          <meshStandardMaterial roughness={1} />
        </instancedMesh>
      )}
    </>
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

export function GolfBackdrop({ course, hole, tier }: { course: CourseId; hole: Hole; tier: Tier }) {
  const b = holeBounds(hole, 0);
  const cx = (b.minX + b.maxX) / 2,
    cz = (b.minZ + b.maxZ) / 2;
  const r0 = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + 220;
  const floor = apronHeight(hole);
  const material = useMemo(() => sculptedMaterial({ vertexColors: true, roughness: 1 }, "ground"), []);
  // The ghost range on high only (draw-call budget).
  const geos = useMemo(() => LAYERS[course].flatMap((L, i) => (L.ghost && tier !== "high" ? [] : [ridgeGeometry(course, L, i, cx, cz, r0, floor, PALETTES[course].deep, tier)])), [course, cx, cz, r0, floor, tier]);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useEffect(() => () => material.dispose(), [material]);
  // Colour, not a grey wash: each layer keeps its own designed haze and
  // the engine's fog is undone on top of it.
  useMemo(() => geos.forEach((g) => keepTargets(g, cx, floor + 10, cz)), [geos, cx, cz, floor]);
  const fogSt = useFogColour((fog) => geos.forEach((g) => unfogGeometry(g, fog)));
  useEffect(() => {
    fogSt.current.hex = -1;
    fogSt.current.t = 1;
  }, [geos, fogSt]);
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={material} />
      ))}
      <RidgeTrees course={course} cx={cx} cz={cz} r0={r0} floor={floor} tier={tier} />
      <StaticBatch id={`golf-bd-${course}`}>
        <Landmarks course={course} cx={cx} cz={cz} r={r0} floor={floor} />
      </StaticBatch>
    </group>
  );
}
