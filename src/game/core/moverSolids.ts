import type { NpcActor } from "./npcs";

/**
 * Cheap dynamic collision: moving villagers and the Han River cyclists are
 * not in the static walk grid, so each frame the avatar is pushed out of a
 * small circle round every nearby walker (and a short capsule along every
 * bike). Nothing allocates; only movers within a few metres are looked at.
 */
/** Avatar radius plus a villager's. */
export const NPC_CLEARANCE = 0.55;
/** Avatar radius plus a rider's width; the capsule runs half a bike each way. */
export const BIKE_CLEARANCE = 0.55;
export const BIKE_HALF = 0.8;
const NEAR = 4;

/** Live cyclists (written by the bike chunk each frame as it poses them). */
export const cyclists = { n: 0, x: new Float32Array(8), z: new Float32Array(8), heading: new Float32Array(8) };

const out: [number, number] = [0, 0];

/** Push (x, z) out of the walkers and bikes; returns a shared pair. */
export function pushFromMovers(x: number, z: number, actors: readonly NpcActor[], bikes: boolean): [number, number] {
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (a.pose === "sit" || a.posture > 0.2) continue;
    const dx = x - a.x,
      dz = z - a.z;
    if (Math.abs(dx) > NEAR || Math.abs(dz) > NEAR) continue;
    const d2 = dx * dx + dz * dz;
    if (d2 >= NPC_CLEARANCE * NPC_CLEARANCE) continue;
    const d = Math.sqrt(d2);
    // Dead centre: shove sideways of the NPC's heading.
    const nx = d > 1e-4 ? dx / d : Math.cos(a.heading),
      nz = d > 1e-4 ? dz / d : -Math.sin(a.heading);
    x = a.x + nx * NPC_CLEARANCE;
    z = a.z + nz * NPC_CLEARANCE;
  }
  if (bikes) {
    for (let i = 0; i < cyclists.n; i++) {
      const bx = cyclists.x[i],
        bz = cyclists.z[i];
      if (Math.abs(x - bx) > NEAR || Math.abs(z - bz) > NEAR) continue;
      const hx = Math.sin(cyclists.heading[i]),
        hz = Math.cos(cyclists.heading[i]);
      const along = Math.max(-BIKE_HALF, Math.min(BIKE_HALF, (x - bx) * hx + (z - bz) * hz));
      const cx = bx + hx * along,
        cz = bz + hz * along;
      const dx = x - cx,
        dz = z - cz,
        d2 = dx * dx + dz * dz;
      if (d2 >= BIKE_CLEARANCE * BIKE_CLEARANCE) continue;
      const d = Math.sqrt(d2);
      x = cx + (d > 1e-4 ? dx / d : -hz) * BIKE_CLEARANCE;
      z = cz + (d > 1e-4 ? dz / d : hx) * BIKE_CLEARANCE;
    }
  }
  out[0] = x;
  out[1] = z;
  return out;
}
