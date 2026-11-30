/**
 * Aerial perspective on our own terms. The engine's fog (world/env/
 * atmosphere.ts: a smoothstep over view depth, golf 320 → 2600 m, plus a
 * height haze that thickens below y −2.5 toward −30, up to 72 %) washes the
 * far ranges and anything low (an apron far below a cliff) to the same
 * grey, whatever colour it was given. Far scenery here stores the
 * colour it should *read* as (already hazed per layer) and its distance
 * from the hole; whenever the fog colour changes, `unfog` writes the vertex
 * or instance colour that the fog will turn back into that target. Colour
 * only: no material or program changes.
 */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { HEIGHT_HAZE } from "../../world/env/atmosphere";

/** The golf fog's range (Game.tsx: presented === "golf"). */
export const FOG_NEAR = 320,
  FOG_FAR = 2600;
/** How much of the fog to undo (a little is kept: depth still reads). */
const UNDO = 0.85;

/** Writes into `out` the colour that fog `fog` at distance `d` turns into `target`. */
export function unfog(target: THREE.Color, d: number, y: number, fog: THREE.Color, out: THREE.Color) {
  const fd = THREE.MathUtils.smoothstep(d, FOG_NEAR, FOG_FAR);
  const fh = THREE.MathUtils.smoothstep(-y, -HEIGHT_HAZE.top, -HEIGHT_HAZE.bottom) * HEIGHT_HAZE.strength;
  const f = Math.min(0.92, 1 - (1 - fd) * (1 - fh)) * UNDO;
  const k = 1 / (1 - f);
  out.setRGB(
    Math.min(1, Math.max(0, (target.r - fog.r * f) * k)),
    Math.min(1, Math.max(0, (target.g - fog.g * f) * k)),
    Math.min(1, Math.max(0, (target.b - fog.b * f) * k)),
  );
  return out;
}

const tgt = new THREE.Color(),
  out = new THREE.Color();
/** Recolour a vertex-coloured geometry from its stored targets and distances. */
export function unfogGeometry(g: THREE.BufferGeometry, fog: THREE.Color) {
  const base = g.userData.base as Float32Array | undefined,
    dist = g.userData.dist as Float32Array | undefined;
  const col = g.getAttribute("color") as THREE.BufferAttribute | undefined;
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  if (!base || !dist || !col) return;
  for (let i = 0; i < dist.length; i++) {
    tgt.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
    unfog(tgt, dist[i], pos.getY(i), fog, out);
    col.setXYZ(i, out.r, out.g, out.b);
  }
  col.needsUpdate = true;
}
/** Stores a geometry's current colours as its targets, with distances from (cx, cy, cz). */
export function keepTargets(g: THREE.BufferGeometry, cx: number, cy: number, cz: number) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const c = g.getAttribute("color") as THREE.BufferAttribute;
  g.userData.base = Float32Array.from(c.array as Float32Array);
  const d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) d[i] = Math.hypot(p.getX(i) - cx, p.getY(i) - cy, p.getZ(i) - cz);
  g.userData.dist = d;
  return g;
}

/** Calls `apply(fogColour)` once now-ish and again whenever the fog colour changes (checked twice a second). */
export function useFogColour(apply: (fog: THREE.Color) => void) {
  const st = useRef({ hex: -1, t: 1 });
  useFrame(({ scene }, dt) => {
    const s = st.current;
    s.t += dt;
    if (s.t < 0.5) return;
    s.t = 0;
    const fog = scene.fog as THREE.Fog | null;
    if (!fog) return;
    const hex = fog.color.getHex();
    if (hex === s.hex) return;
    s.hex = hex;
    apply(fog.color);
  });
  return st;
}

/** The same for an instanced mesh: targets from its instance colours,
 * distances from its instance positions. */
export function keepInstanceTargets(m: THREE.InstancedMesh, cx: number, cy: number, cz: number) {
  const c = m.instanceColor;
  if (!c) return;
  m.userData.base = Float32Array.from((c.array as Float32Array).subarray(0, m.count * 3));
  const e = m.instanceMatrix.array as Float32Array;
  const d = new Float32Array(m.count);
  for (let i = 0; i < m.count; i++) d[i] = Math.hypot(e[i * 16 + 12] - cx, e[i * 16 + 13] - cy, e[i * 16 + 14] - cz);
  m.userData.dist = d;
}
export function unfogInstances(m: THREE.InstancedMesh, fog: THREE.Color) {
  const base = m.userData.base as Float32Array | undefined,
    dist = m.userData.dist as Float32Array | undefined;
  const c = m.instanceColor;
  if (!base || !dist || !c) return;
  const e = m.instanceMatrix.array as Float32Array;
  for (let i = 0; i < dist.length; i++) {
    tgt.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
    unfog(tgt, dist[i], e[i * 16 + 13], fog, out);
    c.setXYZ(i, out.r, out.g, out.b);
  }
  c.needsUpdate = true;
}
