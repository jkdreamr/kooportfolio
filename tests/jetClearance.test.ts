import { describe, expect, it } from "vitest";
import { journeyPose, journeyRidePose, journeyStairs, STAIRS_CLEAR } from "../src/game/core/journeyPath";
import { journeyGate } from "../src/game/core/journey";
import { terrainHeightAt } from "../src/game/core/terrain";
import { canStand } from "../src/game/core/world";
import { FLIGHT_OBSTACLES } from "../src/game/core/heroSpots";
import { doorsInWorld, solidSourcesInWorld } from "../src/game/core/world";
import { cameraTopFor } from "../src/game/core/cameraSolids";
import { WORLD_IDS, type WorldId } from "../src/game/core/worlds";
import { groveField } from "../src/game/world/env/placement";

/**
 * The jet never flies, lands or taxis through a building or a tall prop in
 * any world (the owner saw it roll through the terminal at touchdown).
 * Parts are boxes in the jet's frame (x left, y up from the fuselage axis,
 * z nose; the ground is 1.2 below), checked against every obstacle with a
 * height: buildings to their roofs, the tall props, every walk solid with
 * its camera height (low furniture counts only under the engines), trees,
 * and the scenic groves (drawn only, so no walk solid knows them: Korea's rim
 * pines stood on the runway line, and the owner saw them hang in the frame
 * as the jet and its chase camera came in through their crowns).
 */
type Box = [cx: number, cz: number, hx: number, hz: number, top: number, label: string, bottom?: number];
const PARTS: [x: number, y: number, z: number, hx: number, hy: number, hz: number][] = [
  [0, 0, -0.1, 0.36, 0.36, 3.35], // fuselage, nose to tail cone
  [0, -0.02, -0.2, 4.3, 0.1, 1.05], // wing (yawed ±0.12: chord padded)
  [2.25, -0.45, 0.05, 0.2, 0.2, 0.82], // engines
  [-2.25, -0.45, 0.05, 0.2, 0.2, 0.82],
  [0, 0.2, -2.9, 1.78, 0.08, 0.52], // tailplane
  [0, 0.95, -2.8, 0.1, 0.92, 0.8], // fin
  [0.9, -0.66, -0.6, 0.16, 0.54, 0.17], // main gear legs and wheels
  [-0.9, -0.66, -0.6, 0.16, 0.54, 0.17],
  [0, -0.85, 2.3, 0.1, 0.35, 0.17], // nose gear
];
/** Everything with a height in `world`, as [cx, cz, halfX, halfZ, top]. */
function obstacles(world: WorldId): Box[] {
  const out: Box[] = [];
  for (const o of FLIGHT_OBSTACLES[world]) out.push([o[0], o[1], o[2], o[3], o[4], "tall prop"]);
  for (const d of doorsInWorld(world)) out.push([d.footprint[0], d.footprint[1], d.footprint[2], d.footprint[3], d.anchor[1], d.id]);
  const gate = journeyGate("plane", world);
  // WorldTravel Airport, about the gate: walls and roof, the canopy over the
  // door (its underside 3.1 up), the sign and flag, the front step.
  const [gx, gz] = [gate[0], gate[1] - 9];
  out.push([gx, gz, 4.9, 3.9, 3.7, "terminal"], [gx, gz + 4.1, 4, 0.85, 3.3, "terminal canopy", 3.1]);
  out.push([gx, gz + 3.8, 2.35, 0.2, 4.25, "terminal sign", 3.5], [gx - 3.4, gz, 0.7, 0.3, 5.7, "terminal flag", 3.3]);
  out.push([gx, gz + 5, 2, 1, 0.46, "terminal step"]);
  for (const t of groveField(world)) out.push([t.p[0], t.p[2], 1.6 * t.size, 1.6 * t.size, 7 * t.size, "grove tree"]);
  const seen: Record<string, number> = {};
  for (const { source, solid } of solidSourcesInWorld(world)) {
    const i = (seen[source] = (seen[source] ?? -1) + 1);
    // Trees: trunk footprints; crowns reach ~1.6 m round and ~7 m up.
    if (source === "forest" || source === "koreaParkTrees") {
      out.push([solid[0], solid[1], 1.6, 1.6, 7, `${source} tree`]);
      continue;
    }
    // The terminal and its front step are added as drawn (below), not as
    // their walk footprints with a camera height over the whole box.
    if ((source === "shared" && i === 2) || (source === "fittings" && Math.abs(solid[0] - gate[0]) < 0.01 && Math.abs(solid[1] - (gate[1] - 4)) < 0.01)) continue;
    // Fittings are low (benches, pots, the produce basket, the rail deck: all
    // under 1 m); their camera height (1.4) would put them through the wing.
    const top = source === "fittings" ? 1 : cameraTopFor(source, solid, i);
    if (top !== null) out.push([solid[0], solid[1], solid[2], solid[3], top, `${source} ${i}`]);
  }
  return out;
}

/** Separating-axis test: a heading-rotated rectangle against an axis box. */
function overlaps(cx: number, cz: number, heading: number, hx: number, hz: number, b: Box, pad: number) {
  const c = Math.cos(heading),
    s = Math.sin(heading);
  // Local +x (left) is world (cos h, −sin h); local +z (nose) is (sin h, cos h).
  const ux = [c, -s],
    uz = [s, c];
  const dx = b[0] - cx,
    dz = b[1] - cz;
  const bx = b[2] + pad,
    bz = b[3] + pad;
  // World axes.
  if (Math.abs(dx) > bx + Math.abs(ux[0]) * hx + Math.abs(uz[0]) * hz) return false;
  if (Math.abs(dz) > bz + Math.abs(ux[1]) * hx + Math.abs(uz[1]) * hz) return false;
  // The jet's axes.
  if (Math.abs(dx * ux[0] + dz * ux[1]) > hx + bx * Math.abs(ux[0]) + bz * Math.abs(ux[1])) return false;
  if (Math.abs(dx * uz[0] + dz * uz[1]) > hz + bx * Math.abs(uz[0]) + bz * Math.abs(uz[1])) return false;
  return true;
}

type Pose = { x: number; y: number; z: number; heading: number; pitch: number; roll?: number };
/** The first obstacle any jet part touches, or "". */
function hit(pose: Pose, boxes: Box[], pad = 0.25) {
  const c = Math.cos(pose.heading),
    s = Math.sin(pose.heading);
  // Attitude lifts or drops a part's ends: grow its vertical reach.
  const tilt = Math.abs(Math.sin(pose.pitch)) * 3.4 + Math.abs(Math.sin(pose.roll ?? 0)) * 4.3;
  for (const [px, py, pz, hx, hy, hz] of PARTS) {
    const cx = pose.x + px * c + pz * s,
      cz = pose.z - px * s + pz * c;
    const bottom = pose.y + py - hy - tilt;
    const top = pose.y + py + hy + tilt;
    for (const b of boxes)
      if (b[4] > bottom && (b[6] ?? 0) < top && overlaps(cx, cz, pose.heading, hx, hz, b, pad)) return b[5];
  }
  return "";
}

/** The apron stairs (TravelVehicles PassengerStairs, steps from x −3.15 to
 * −0.73 and z −2.1 to −1.3 about the group, up to 0.72), docked (1) or
 * waiting clear of the taxi turn (0). */
function stairs(world: WorldId, dock: number): Box {
  const at = { x: 0, y: 0, z: 0 };
  journeyStairs(world, world, dock, at);
  return [at.x - 1.94, at.z - 1.7, 1.21, 0.4, 0.72, "apron stairs"];
}

describe("the jet's journey clears every building and prop", () => {
  it.each(WORLD_IDS)("%s: take-off, flight, landing and taxi touch nothing", (world) => {
    const boxes = obstacles(world);
    // Leaving, the jet rolls away from its docked stairs; arriving, the
    // stand's stairs wait clear until it has stopped.
    const leaving = [...boxes, stairs(world, 1)],
      arriving = [...boxes, stairs(world, 0)];
    for (let i = 0; i <= 4000; i++) {
      const p = i / 4000;
      const pose = journeyPose("plane", p, world);
      const what = hit(pose, p < 0.5 ? leaving : arriving);
      expect(what, `${world} p=${p.toFixed(4)} at ${pose.x.toFixed(1)},${pose.y.toFixed(1)},${pose.z.toFixed(1)}`).toBe("");
    }
    // Parked, docked: the stairs clear the fuselage and engines (they meet the door).
    expect(hit(journeyPose("plane", 1, world), [stairs(world, 1)], 0.02)).toBe("");
  });

  it.each(WORLD_IDS)("%s: no grove tree stands beside the runway lines, where the chase camera flies", (world) => {
    // North of the stand the jet rolls, climbs out and comes home low, with
    // the camera up to 11 m off its left wing and under 7 m up.
    const out = journeyPose("plane", 0, world).x,
      home = journeyPose("plane", 0.85, world).x,
      gate = journeyGate("plane", world);
    for (const t of groveField(world))
      if (t.p[2] > gate[1] + 4)
        expect(Math.min(Math.abs(t.p[0] - out), Math.abs(t.p[0] - home)), `tree at ${t.p[0].toFixed(1)},${t.p[2].toFixed(1)}`).toBeGreaterThan(6.5);
  });

  it.each(WORLD_IDS)("%s: the jet comes home from the open north, never over the terminal", (world) => {
    const gate = journeyGate("plane", world);
    for (let i = 0; i <= 2000; i++) {
      const pose = journeyPose("plane", i / 2000, world);
      // Low (under 12 m) only on the stand's side of the terminal's front.
      if (pose.y < 13.2) expect(pose.z, `p=${i / 2000}`).toBeGreaterThan(gate[1] + 1.5);
    }
  });

  it.each(WORLD_IDS.flatMap((a) => WORLD_IDS.filter((b) => b !== a).map((b) => [a, b] as const)))(
    "%s → %s: outside the veil the jet is on the shown region's own track",
    (from, to) => {
      for (let i = 0; i <= 400; i++) {
        const p = i / 400;
        if (p > 0.3 && p < 0.7) continue;
        const ride = journeyRidePose("plane", p, from, to, p < 0.5 ? from : to);
        const own = journeyPose("plane", p, p < 0.5 ? from : to);
        expect(Math.hypot(ride.x - own.x, ride.z - own.z), `p=${p}`).toBeLessThan(1e-6);
      }
    },
  );
});

describe("journey props are grounded in the region they are drawn in", () => {
  it.each(WORLD_IDS.flatMap((a) => WORLD_IDS.filter((b) => b !== a).map((b) => [a, b] as const)))(
    "%s → %s: each stand's stairs only in their own region, on its apron",
    (from, to) => {
      const at = { x: 0, y: 0, z: 0 };
      for (const shown of [from, to])
        for (const stand of [from, to])
          for (const dock of [0, 0.5, 1]) {
            const drawn = journeyStairs(stand, shown, dock, at);
            // Never another region's coordinates (the stairs in Korea's sky).
            expect(drawn, `${stand} stairs while ${shown} is shown`).toBe(stand === shown);
            if (!drawn) continue;
            // The group sits 1.2 above the ground its steps stand on.
            const [gx, gz] = journeyGate("plane", shown);
            expect(at.y - 1.2).toBe(0);
            for (const [dx, dz] of [[-3.15, -2.1], [-0.73, -1.3], [-3.15, -1.3], [-0.73, -2.1]]) {
              expect(terrainHeightAt(at.x + dx, at.z + dz, shown), `${shown} stairs foot`).toBeLessThan(0.05);
              expect(canStand(at.x + dx, at.z + dz, shown), `${shown} stairs foot on the island`).toBe(true);
            }
            expect(Math.hypot(at.x - gx, at.z - gz - 4)).toBeLessThanOrEqual(STAIRS_CLEAR + 1e-9);
          }
    },
  );
});
