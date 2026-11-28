/** Eight concepts: four routes (targets 1–4) and a depth tag. Each down deals one per depth. */
import { R } from "./routes";
import { draw } from "./rng";

export type Depth = 0 | 1 | 2; // short, medium, deep
export type Concept = { name: string; depth: Depth; routes: readonly [number, number, number, number] };

export const PLAYS: readonly Concept[] = [
  { name: "Sticks", depth: 0, routes: [R.curl, R.out, R.curl, R.flat] },
  { name: "Slants", depth: 0, routes: [R.slant, R.drag, R.slant, R.flat] },
  { name: "Mesh", depth: 0, routes: [R.drag, R.curl, R.drag, R.wheel] },
  { name: "Curls", depth: 1, routes: [R.curl, R.in, R.curl, R.flat] },
  { name: "Smash", depth: 1, routes: [R.curl, R.corner, R.curl, R.drag] },
  { name: "Drive", depth: 1, routes: [R.post, R.drag, R.in, R.flat] },
  { name: "Flood", depth: 2, routes: [R.go, R.out, R.corner, R.flat] },
  { name: "Verts", depth: 2, routes: [R.go, R.post, R.go, R.wheel] },
];
const BY_DEPTH: readonly (readonly number[])[] = [0, 1, 2].map((d) => PLAYS.flatMap((p, i) => (p.depth === d ? [i] : [])));

/** Deals one concept per depth into `out` (short, medium, deep), one draw each. */
export function dealPlays(rng: Int32Array, stream: number, out: Int8Array): Int8Array {
  for (let d = 0; d < 3; d++) {
    const pool = BY_DEPTH[d];
    out[d] = pool[Math.min(pool.length - 1, Math.floor(draw(rng, stream) * pool.length))];
  }
  return out;
}
/** The dealt card whose depth fits the distance to go. */
export const defaultPick = (toGo: number) => (toGo <= 4 ? 0 : toGo <= 10 ? 1 : 2);
