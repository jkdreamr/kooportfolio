/**
 * The tee postcard (PLAN_GOLF3 §2.1-2.2): a composed view from behind the
 * first tee that the intro settles on for a breath, and the scenery trees
 * placed so they frame it (never over the lens, the pin or the line).
 * Pure: analytic projection only, no three.js scene.
 */
import { fairwayHalf, heightAt, stationOf, surfaceAt, teeBoxes, treesOf } from "../../core/golf/terrain";
import type { Hole, Tree } from "../../core/golf/types";
import { address, intro, pose, segments, type Pose } from "./camera";

/** Horizontal direction the afternoon sun shines from (golf holds 12.25 h). */
export const SUN: readonly [number, number] = [-0.62, 0.78];

const fovOf = (portrait: boolean) => ((portrait ? 62 : 50) * Math.PI) / 180;
const aspectOf = (portrait: boolean) => (portrait ? 390 / 844 : 1.6);
/** The intro card's rectangle (fractions of the frame from the top-left). */
const CARD = { x0: 0.35, x1: 0.65, y0: 0.74, y1: 0.98 };

type View = { px: number; py: number; pz: number; fx: number; fy: number; fz: number; rx: number; rz: number; ux: number; uy: number; uz: number; t: number; aspect: number };
function view(p: Pose, portrait: boolean): View {
  let fx = p.tx - p.px,
    fy = p.ty - p.py,
    fz = p.tz - p.pz;
  const l = Math.hypot(fx, fy, fz) || 1;
  fx /= l;
  fy /= l;
  fz /= l;
  // Right = forward x world up; camera up = right x forward.
  let rx = -fz,
    rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  rz /= rl;
  return { px: p.px, py: p.py, pz: p.pz, fx, fy, fz, rx, rz, ux: -rz * fy, uy: rz * fx - rx * fz, uz: rx * fy, t: Math.tan(fovOf(portrait) / 2), aspect: aspectOf(portrait) };
}
/** Screen position (0..1 from the top-left) and depth of a world point. */
function project(v: View, x: number, y: number, z: number) {
  const dx = x - v.px,
    dy = y - v.py,
    dz = z - v.pz;
  const d = dx * v.fx + dy * v.fy + dz * v.fz;
  const sx = dx * v.rx + dz * v.rz,
    sy = dx * v.ux + dy * v.uy + dz * v.uz;
  return { x: 0.5 + (sx / (d * v.t * v.aspect)) * 0.5, y: 0.5 - (sy / (d * v.t)) * 0.5, d };
}
type Sphere = { x: number; y: number; z: number; r: number };
const sphereOf = (t: Tree): Sphere => ({ x: t.x, y: t.y + t.cy, z: t.z, r: Math.max(t.crx, t.cry) });
const lensGap = (p: Pose, s: Sphere) => Math.hypot(s.x - p.px, s.y - p.py, s.z - p.pz) - s.r;
/** Share of the frame a sphere covers (0 when behind the lens or off frame). */
function coverage(v: View, s: Sphere) {
  const q = project(v, s.x, s.y, s.z);
  if (q.d <= s.r * 0.5) return 0;
  const rho = s.r / (q.d * v.t); // radius in half-frame heights
  const ry = rho * 0.5,
    rx = ry / v.aspect;
  // Clip the disc's bounding box to the frame.
  const w = Math.max(0, Math.min(1, q.x + rx) - Math.max(0, q.x - rx)),
    h = Math.max(0, Math.min(1, q.y + ry) - Math.max(0, q.y - ry));
  return w * h * (Math.PI / 4);
}
/** Does the segment lens → point pass through the sphere before the point? */
function hides(p: Pose, s: Sphere, x: number, y: number, z: number) {
  const dx = x - p.px,
    dy = y - p.py,
    dz = z - p.pz;
  const L = Math.hypot(dx, dy, dz);
  const k = ((s.x - p.px) * dx + (s.y - p.py) * dy + (s.z - p.pz) * dz) / (L * L);
  if (k <= 0 || k >= 1) return false;
  return Math.hypot(p.px + dx * k - s.x, p.py + dy * k - s.y, p.pz + dz * k - s.z) < s.r * 0.85;
}

export type Postcard = { pose: Pose; score: number; groundShare: number; nearest: number };
const cache = new Map<string, Postcard>();

/** The composed tee view: behind the first tee on the play line, the green
 * just above the middle of the frame and clear of the intro card, no tree
 * near the lens, tree masses in the outer thirds. Always returns a pose. */
export function postcard(hole: Hole, portrait: boolean, trees: readonly Tree[] = treesOf(hole)): Postcard {
  const key = `${hole.id}:${portrait ? 1 : 0}:${trees.length}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const t = teeBoxes(hole)[0];
  const g = hole.green;
  const gy = heightAt(hole, g.x, g.z);
  const drop = t.level - gy > 6;
  const spheres = trees.map(sphereOf);
  // Aim toward the green, nudged back toward the line so doglegs show the
  // fairway as well as the flag.
  let best: Postcard | null = null;
  let k = 0;
  for (const back of [11, 8, 14])
    for (const up of [3.2, 2.2, 4.4])
      for (const side of [0, -3, 3]) {
        k++;
        const p = pose();
        p.px = t.x - t.ux * back - t.uz * side;
        p.pz = t.z - t.uz * back + t.ux * side;
        p.py = Math.max(t.level, heightAt(hole, p.px, p.pz)) + up;
        // Pitch so the green sits 40 % (portrait 36 %) from the top.
        const hx = g.x - p.px,
          hz = g.z - p.pz;
        const dist = Math.hypot(hx, hz);
        const el = Math.atan2(gy + 1 - p.py, dist);
        const want = portrait ? 0.36 : 0.4;
        const off = Math.atan((1 - want * 2) * Math.tan(fovOf(portrait) / 2));
        const pitch = el - off;
        p.tx = p.px + (hx / dist) * 100;
        p.tz = p.pz + (hz / dist) * 100;
        p.ty = p.py + Math.tan(pitch) * 100;
        const v = view(p, portrait);
        let nearest = Infinity,
          bad = false;
        let left = 0,
          right = 0,
          worst = 0,
          hidden = 0;
        for (const s of spheres) {
          const gap = lensGap(p, s);
          nearest = Math.min(nearest, gap);
          const cov = coverage(v, s);
          worst = Math.max(worst, cov);
          if (gap < 14 || cov > 0.07) bad = true;
          // A crown over the flag (a dogleg's corner trees can't be helped).
          if (hides(p, s, g.x, gy + 1.2, g.z)) hidden = 1;
          const q = project(v, s.x, s.y, s.z);
          if (q.x < 1 / 3) left += cov;
          else if (q.x > 2 / 3) right += cov;
        }
        const gc = project(v, g.x, gy, g.z);
        if (gc.x > CARD.x0 && gc.x < CARD.x1 && gc.y > CARD.y0 && gc.y < CARD.y1) bad = true;
        // Foreground share: frame rows showing ground nearer than 30 m.
        const near = project(v, p.px + (hx / dist) * 30, heightAt(hole, p.px + (hx / dist) * 30, p.pz + (hz / dist) * 30), p.pz + (hz / dist) * 30);
        const groundShare = Math.max(0, Math.min(1, 1 - near.y));
        // Horizon height from the top of the frame.
        const horizon = 0.5 - (Math.tan(-pitch) / Math.tan(fovOf(portrait) / 2)) * 0.5;
        let score = 0;
        score -= Math.max(0, Math.abs(groundShare - 0.4) - 0.06) * 6;
        score -= Math.max(0, Math.abs(horizon - 0.35) - 0.05) * 4;
        for (const m of [left, right]) score -= Math.max(0, m < 0.06 ? 0.06 - m : m - 0.18) * 2;
        if (drop) score += up * 0.05;
        score -= worst + hidden;
        score -= k * 1e-4;
        if (bad) score -= 10;
        const r = { pose: p, score, groundShare, nearest };
        if (!best || r.score > best.score) best = r;
      }
  cache.set(key, best as Postcard);
  return best as Postcard;
}

/** Every lens the scenery has to keep clear of: both postcards, each tee's
 * address at its aim to the green, and the fly-back's last samples. */
export function sceneryCams(hole: Hole) {
  const out: Pose[] = [postcard(hole, false).pose, postcard(hole, true).pose];
  const g = hole.green;
  const h = (x: number, z: number) => heightAt(hole, x, z);
  for (const t of teeBoxes(hole))
    for (const portrait of [false, true]) out.push(address(pose(), h, t.x, t.z, Math.atan2(g.x - t.x, -(g.z - t.z)), 150, portrait, false, g.x, g.z));
  const seg = segments(hole.line);
  const nudge = flybackNudge(treesOf(hole));
  for (const u of [0.5, 0.6, 0.68]) out.push(intro(pose(), h, u, hole.line, seg, out[2], out[0], nudge));
  return out;
}

export const FRAME_DIMS = {
  oak: { trunkR: 0.38, cy: 4.4, crx: 4.6, cry: 2.7 },
  eucalyptus: { trunkR: 0.3, cy: 11.5, crx: 3.3, cry: 5.5 },
  pine: { trunkR: 0.28, cy: 9, crx: 2.9, cry: 3.4 },
  maple: { trunkR: 0.25, cy: 4.6, crx: 3.2, cry: 2.8 },
} as const;
/** 0..1 hash from a tree's tint (a second, independent draw). */
export const hash = (t: number, k: number) => {
  const v = Math.sin(t * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Big trees either side ahead of the tee that frame the postcard, plus one
 * wing tree beside the tee on the side away from the address camera.
 * Scenery only (wide of any line), so the course plays as before. */
export function framingTrees(hole: Hole, existing: readonly Tree[]): Tree[] {
  const frame = hole.frame ?? (hole.trees[0] ? [hole.trees[0].species] : []);
  if (!frame.length) return [];
  const t = teeBoxes(hole)[0];
  const cams = sceneryCams(hole);
  const pc = cams[0];
  const g = hole.green;
  const gy = heightAt(hole, g.x, g.z);
  const out: Tree[] = [];
  let k = 0;
  const place = (a: number, b: number, species: (typeof frame)[number], r: number, keep: number, lineGap: number) => {
    const x = t.x + t.ux * a - t.uz * b,
      z = t.z + t.uz * a + t.ux * b;
    const surf = surfaceAt(hole, x, z);
    if (surf !== "rough" && surf !== "deep" && surf !== "ob") return false;
    const d = FRAME_DIMS[species];
    const st = stationOf(hole, x, z);
    if (Math.abs(st.d) < fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1) + d.crx + lineGap) return false;
    if ([...existing, ...out].some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 30)) return false;
    const size = 1.05 + r * 0.3;
    const tree: Tree = { x, z, y: heightAt(hole, x, z), species, trunkR: d.trunkR * size, trunkH: d.cy * 0.6 * size, cy: d.cy * size, crx: d.crx * size, cry: d.cry * size, tint: hash(r, 7) };
    const s = sphereOf(tree);
    if (cams.some((c, i) => lensGap(c, s) < (i < 2 ? Math.max(14, keep) : keep))) return false;
    if (hides(pc, s, g.x, gy + 1.2, g.z) || hides(cams[1], s, g.x, gy + 1.2, g.z)) return false;
    out.push(tree);
    return true;
  };
  for (const side of [-1, 1] as const)
    for (const [a0, b0] of [
      [34, 20],
      [46, 26],
      [60, 34],
    ] as const) {
      k++;
      const r = hash(hole.base.seed * 0.013 + k * 0.17, 5);
      const species = frame[k % 2 ? 0 : frame.length - 1];
      // Jittered; if the slot is blocked, try it a little wider.
      for (const wide of [0, 6, 12]) if (place(a0 + r * 5, side * (b0 + wide + hash(r, 6) * 4), species, r, 16, 4)) break;
    }
  // The wing tree: level with the tee, well out to the side away from the
  // address camera (which sits right of the ball), so its crown edges the
  // address view without hanging over the lens.
  const r = hash(hole.base.seed * 0.021, 9);
  for (const [a, b] of [
    [2, -15],
    [-2, -17],
    [6, -18],
    [2, -21],
  ] as const)
    if (place(a + r * 2, b - r * 2, frame[0], r, 12, 6)) break;
  return out;
}

/** Where a world point lands in a pose's frame (0..1 from the top-left). */
export const screenOf = (p: Pose, portrait: boolean, x: number, y: number, z: number) => project(view(p, portrait), x, y, z);

/** The fly-back's side-step: moves a pose sideways (up to 8 m, smoothly)
 * away from any crown within 14 m of the lens, keeping its height. */
export function flybackNudge(trees: readonly Tree[]) {
  const sph = trees.map(sphereOf);
  return (p: Pose) => {
    let ox = 0,
      oz = 0;
    for (const s of sph) {
      const dx = p.px - s.x,
        dz = p.pz - s.z;
      const d = Math.hypot(dx, p.py - s.y, dz) - s.r;
      if (d >= 14) continue;
      const l = Math.hypot(dx, dz) || 1;
      const k = ((14 - Math.max(0, d)) / 14) ** 2 * 8;
      ox += (dx / l) * k;
      oz += (dz / l) * k;
    }
    const m = Math.hypot(ox, oz);
    if (m > 8) {
      ox *= 8 / m;
      oz *= 8 / m;
    }
    p.px += ox;
    p.pz += oz;
  };
}
