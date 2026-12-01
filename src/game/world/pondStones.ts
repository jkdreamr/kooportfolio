import { hash01 } from "../core/coast";
import { POND } from "../core/pond";
import { terrainHeightAt } from "../core/terrain";
import { VILLAGE_FILL } from "../core/villageFill";
import type { WorldId } from "../core/worlds";
import type { RockPiece } from "./env/placement";

/** Half-extents of the village fill's little pond (its water disc). */
export const FILL_POND = [1.6, 1.08] as const;

/**
 * Garden stones round each pond of Home, Stanford and Korea: uneven sizes, turns
 * and gaps, a few anchor boulders, every base sunk in the bank, darker wet
 * ones dipping into the water and pebbles strewn on the lawn side. Baked by
 * the village fill into one mesh on the island granite's material
 * (env/Rocks), so they take its moss, grain and light.
 */
export function pondStones(world: WorldId): (RockPiece & { anchor?: boolean })[] {
  const ponds: number[][] = world === "home" ? [] : [[POND.x, POND.z, POND.radiusX, POND.radiusZ, 1]];
  // Korea has the one pond (its stones are baked by korea/KoreaPlaza).
  if (world !== "korea")
    for (const [kind, x, z] of VILLAGE_FILL[world]) if (kind === "pond") ponds.push([x, z, ...FILL_POND, 0.42]);
  const stones: (RockPiece & { anchor?: boolean })[] = [];
  ponds.forEach(([px, pz, rx, rz, k], p) => {
    const ground = 0.2 + terrainHeightAt(px, pz, world);
    for (let a = 0, i = 0; a < Math.PI * 2 - 0.04; i++) {
      const h = (n: number) => hash01(i, p * 16 + n, 87);
      const anchor = i % 6 === 2;
      const size = k * (anchor ? 0.6 + h(1) * 0.26 : 0.2 + h(1) * h(2) * 0.4);
      const c = Math.cos(a),
        s = Math.sin(a);
      // The ellipse's outward normal here.
      const nl = Math.hypot(c / rx, s / rz);
      const nx = c / rx / nl,
        nz = s / rz / nl;
      const put = (out: number, r: number, v: number, big = false) => {
        // Mostly rounded river stones; now and then a flat slab or a leaning pair.
        const variant = v < 0.76 ? 2 : v < 0.9 ? 0 : 3;
        const height = (variant === 2 ? 0.95 : variant ? 0.5 : 0.36) * (0.75 + h(5) * 0.5);
        stones.push({
          x: px + rx * c + nx * out,
          // Sunk: a boulder by a third, a slab by a sixth, a wet one deeper.
          y: ground - r * height * (variant === 2 ? 0.34 : 0.16) - (out < 0 ? 0.05 * k : 0),
          z: pz + rz * s + nz * out,
          size: r,
          height,
          angle: h(6) * 6.3,
          variant,
          // Wet stone at the waterline reads darker.
          tone: h(7) - (out < 0 ? 1.3 : 0),
          anchor: big,
        });
      };
      put(anchor ? -0.12 * k : (h(4) - 0.4) * 0.55 * k, size, anchor ? h(3) * 0.85 : h(3), anchor && k === 1);
      if (h(8) < 0.34) put((0.55 + h(9) * 0.5) * k + size, k * (0.09 + h(10) * 0.08), 0);
      // On by this stone's width along the rim, now and then leaving a gap.
      a += (size * 1.6 + (h(11) < 0.14 ? (0.4 + h(12) * 0.6) * k : 0)) / Math.hypot(rx * s, rz * c);
    }
  });
  return stones;
}

/** Walk solids [x, z, half, half] for the big pond's anchor boulders (a
 * square inside each stone); pebbles and the fill ponds' stones stay walkable.
 * Korea leaves out those under its north-bank deck (korea/KoreaPlaza). */
export const pondBoulderSolids = (world: WorldId, keep = (_x: number, _z: number, _r: number) => true) =>
  pondStones(world)
    .filter((st) => st.anchor && keep(st.x, st.z, st.size))
    .map(({ x, z, size }) => [x, z, size * 0.6, size * 0.6].map((n) => Math.round(n * 1000) / 1000));

/** The deck along Korea's north bank stands on these stones' spots. */
export const underKoreaDeck = (x: number, z: number, size: number) =>
  z - size * 0.3 < POND.z - 4.2 && x - size * 0.3 < POND.x + 2.6;
