import * as THREE from "three";
import type { Sheet } from "./subwayArt";

/**
 * Painted quads, merged into one geometry per sheet: signs, posters, LED
 * faces, floor decals, glass. `face` is the direction the quad looks at
 * ("+x" is read by someone standing at +x looking back).
 */
export type Face = "+x" | "-x" | "+z" | "-z" | "+y";
export type Quad = {
  cell: string;
  /** Centre. */
  p: readonly [number, number, number];
  w: number;
  h: number;
  face: Face;
  /** Sub-rect of the cell (0..1, from the cell's top-left). */
  sub?: readonly [number, number, number, number];
};
const RIGHT: Record<Face, [number, number, number]> = {
  "+x": [0, 0, -1],
  "-x": [0, 0, 1],
  "+z": [1, 0, 0],
  "-z": [-1, 0, 0],
  "+y": [1, 0, 0],
};
const UP: Record<Face, [number, number, number]> = {
  "+x": [0, 1, 0],
  "-x": [0, 1, 0],
  "+z": [0, 1, 0],
  "-z": [0, 1, 0],
  "+y": [0, 0, -1],
};
/** A quad from explicit centre, right and up half-vectors (slopes). */
export type FreeQuad = { cell: string; p: readonly number[]; r: readonly number[]; u: readonly number[] };

export function buildQuads(sheet: Sheet, quads: readonly (Quad | FreeQuad)[]) {
  const pos = new Float32Array(quads.length * 12),
    uv = new Float32Array(quads.length * 8),
    index: number[] = [];
  quads.forEach((q, i) => {
    let r: readonly number[], u: readonly number[];
    if ("face" in q) {
      r = RIGHT[q.face].map((v) => (v * q.w) / 2);
      u = UP[q.face].map((v) => (v * q.h) / 2);
    } else {
      r = q.r;
      u = q.u;
    }
    const [x, y, z] = q.p;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    corners.forEach(([a, b], k) => {
      pos[i * 12 + k * 3] = x + r[0] * a + u[0] * b;
      pos[i * 12 + k * 3 + 1] = y + r[1] * a + u[1] * b;
      pos[i * 12 + k * 3 + 2] = z + r[2] * a + u[2] * b;
    });
    let [u0, v0, u1, v1] = sheet.uv(q.cell);
    const sub = "sub" in q ? q.sub : undefined;
    if (sub) {
      const du = u1 - u0,
        dv = v1 - v0;
      [u0, u1] = [u0 + du * sub[0], u0 + du * sub[2]];
      [v0, v1] = [v1 - dv * sub[3], v1 - dv * sub[1]];
    }
    uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
    const o = i * 4;
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
/** The one unlit program: a map, no fog, no lights. */
export function signMaterial(map: THREE.Texture, glass = false) {
  return new THREE.MeshBasicMaterial({
    map,
    toneMapped: false,
    transparent: glass,
    opacity: glass ? 0.26 : 1,
    depthWrite: !glass,
    side: glass ? THREE.DoubleSide : THREE.FrontSide,
    // Signs, posters and decals sit a centimetre or two off their walls and
    // floors; pull them forward in depth too so they never shimmer at range.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
}
