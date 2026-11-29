import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import {
  BOOM_MIN_DISTANCE,
  BOOM_PULL_SECONDS,
  BOOM_SPRING_SECONDS,
  EXPLORE_ELEVATION,
  EXPLORE_FOV,
  azimuthOf,
  explorePose,
  makeViewPose,
  obstacleAt,
  setBoomObstacles,
  shoulderWeight,
  stepBoomSpring,
} from "../src/game/engine/view";
import { castBoom, clearBoom, resetBoomMemo } from "../src/game/engine/boom";
import { ISLAND_CAMERA_OFFSET } from "../src/game/core/islandView";
import { FLIGHT_OBSTACLES } from "../src/game/core/heroSpots";
import { doorsInWorld, solidSourcesInWorld, walkHeightAt } from "../src/game/core/world";
import { terrainHeightAt } from "../src/game/core/terrain";
import {
  CAMERA_HEIGHTS,
  boxGridBlocked,
  buildBoxGrid,
  cameraSolidsFor,
  cameraTopFor,
} from "../src/game/core/cameraSolids";
import { MAX_EXPLORE_DISTANCE, MIN_EXPLORE_DISTANCE, clampExploreDistance } from "../src/game/core/worldView";
import {
  PAINTED_HEADING,
  WALK_ASSIST_AFTER,
  stepWalkLook,
  walkInput,
  walkLook,
  walkLookReset,
} from "../src/game/core/walkLook";
import { parseLookPrefs } from "../src/game/core/lookPrefsStore";
import { bestClearAzimuth, followRate } from "../src/game/world/walkRig";

const offset = new Vector3(...ISLAND_CAMERA_OFFSET);
const base = azimuthOf(offset);
const worlds = ["home", "stanford", "korea"] as const;

describe("camera-relative walking", () => {
  it("is today's mapping at yaw 0, and W walks where the camera looks at any yaw", () => {
    const [x0, z0] = walkInput(0, -1, 0);
    expect([x0, z0]).toEqual([-0.55, -0.83]);
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += Math.PI / 7) {
      const az = base + yaw;
      // Camera forward, flattened: from the camera toward the player.
      const fx = -Math.sin(az),
        fz = -Math.cos(az);
      const [wx, wz] = walkInput(0, -1, yaw + base - PAINTED_HEADING);
      const len = Math.hypot(wx, wz);
      expect(wx / len).toBeCloseTo(fx, 6);
      expect(wz / len).toBeCloseTo(fz, 6);
      // D is 90° clockwise (seen from above) of W: screen-right.
      const [dx, dz] = walkInput(1, 0, yaw + base - PAINTED_HEADING);
      expect(dx * wx + dz * wz).toBeCloseTo(0, 9);
      expect((dx * Math.cos(az) - dz * Math.sin(az)) / Math.hypot(dx, dz)).toBeCloseTo(1, 6);
    }
  });
});

describe("boom cast", () => {
  const target = { x: 0, y: 1.4, z: 0 };
  it("comes in continuously behind a wall, never under the minimum", () => {
    let previous = BOOM_MIN_DISTANCE;
    for (let w = 1; w <= 8.0001; w += 0.1) {
      const wall = (x: number, z: number) => x * Math.sin(base) + z * Math.cos(base) > w;
      const d = castBoom(target, base, EXPLORE_ELEVATION, 10, wall);
      expect(d).toBeGreaterThanOrEqual(BOOM_MIN_DISTANCE);
      if (w >= 1.5) expect(d).toBeLessThanOrEqual(w / Math.cos(EXPLORE_ELEVATION));
      if (w > 1.6) expect(d).toBeGreaterThan(w / Math.cos(EXPLORE_ELEVATION) - 0.5);
      expect(d - previous).toBeLessThan(0.3);
      expect(d).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = d;
    }
  });
  it("passes over low solids and under roofs it does not touch", () => {
    const grid = buildBoxGrid([[Math.sin(base) * 4, Math.cos(base) * 4, 1, 1, 1, -Infinity]]);
    const low = (x: number, z: number, y: number) => boxGridBlocked(grid, x, z, y);
    expect(castBoom(target, base, EXPLORE_ELEVATION, 6, low)).toBe(6);
    const roof = buildBoxGrid([[Math.sin(base) * 4, Math.cos(base) * 4, 1.5, 1.5, 4.8, 3.4]]);
    const over = (x: number, z: number, y: number) => boxGridBlocked(roof, x, z, y);
    expect(castBoom(target, base, EXPLORE_ELEVATION, 6, over)).toBe(6);
    expect(castBoom(target, base, (30 * Math.PI) / 180, 6, over)).toBeLessThan(5);
  });
  it("starts a walk view where the boom is clear", () => {
    const behind = (x: number, z: number) => x * Math.sin(base) + z * Math.cos(base) > 1.5;
    expect(bestClearAzimuth(target, base, 6, () => false)).toBe(base);
    const turned = bestClearAzimuth(target, base, 6, behind);
    expect(turned).not.toBe(base);
    expect(castBoom(target, turned, EXPLORE_ELEVATION, 6, behind)).toBeGreaterThanOrEqual(3.5);
    expect(bestClearAzimuth(target, base, 6, behind)).toBe(turned);
  });
});

describe("camera solids", () => {
  it("has a height rule for every walk-solid source (unknown ones block as tall)", () => {
    for (const world of worlds)
      for (const { source, solid } of solidSourcesInWorld(world)) {
        if (source in CAMERA_HEIGHTS) continue;
        // A source added later (props, gates) still blocks the boom.
        expect(cameraTopFor(source, solid, 0)).toBeGreaterThanOrEqual(2.4);
      }
    expect(Object.keys(CAMERA_HEIGHTS)).toEqual(
      expect.arrayContaining(["shared", "forest", "gardens", "doors", "campus", "koreaLandmarks", "koreaSights", "homeCommunity", "homeGardens"]),
    );
  });

  it("looks along Sungnyemun's arch from inside it instead of collapsing", () => {
    const grid = buildBoxGrid(cameraSolidsFor("korea"));
    const blocked = (x: number, z: number, y: number) => boxGridBlocked(grid, x, z, y);
    for (const az of [Math.PI / 2, -Math.PI / 2]) {
      resetBoomMemo();
      const turned = new Vector3(Math.sin(az), 0.5, Math.cos(az));
      const pose = explorePose(makeViewPose(), { x: -38, y: 0.18, z: 12 }, turned, 6, EXPLORE_FOV);
      const safe = clearBoom({ distance: 0, elevation: 0 }, pose.target, az, 6, blocked);
      expect(safe.distance).toBeGreaterThan(3);
    }
  });
  /** Everything the walk camera tests in a world (Hub boomBlocked +
   * Game.tsx worldObstacles), minus trees and the hill. */
  function worldCamera(world: (typeof worlds)[number]) {
    const grid = buildBoxGrid(cameraSolidsFor(world));
    setBoomObstacles([
      ...FLIGHT_OBSTACLES[world],
      ...doorsInWorld(world).map(
        ({ footprint, anchor }) => [footprint[0], footprint[1], footprint[2] + 0.4, footprint[3] + 0.4, anchor[1]] as const,
      ),
    ]);
    return (x: number, z: number, y: number) =>
      boxGridBlocked(grid, x, z, y) || terrainHeightAt(x, z, world) > y - 0.6;
  }
  for (const world of worlds)
    it(`${world}: at every door spot, 16 yaws and every boom length, the lens is in no solid`, () => {
      const blocked = worldCamera(world);
      const list = [
        ...FLIGHT_OBSTACLES[world],
        ...doorsInWorld(world).map(
          ({ footprint, anchor }) => [footprint[0], footprint[1], footprint[2] + 0.4, footprint[3] + 0.4, anchor[1]] as const,
        ),
      ];
      let squeezed = 0,
        total = 0;
      try {
        for (const door of doorsInWorld(world))
          for (let k = 0; k < 16; k++)
            for (const reach of [MIN_EXPLORE_DISTANCE, 6, MAX_EXPLORE_DISTANCE]) {
              resetBoomMemo();
              const feet = { x: door.x, y: 0.18 + walkHeightAt(door.x, door.z, world), z: door.z };
              const az = base + (k / 16) * Math.PI * 2;
              const turned = new Vector3(Math.sin(az), 0.5, Math.cos(az));
              const pose = explorePose(makeViewPose(), feet, turned, reach, EXPLORE_FOV);
              const pivot = { x: feet.x, y: feet.y + 1.05, z: feet.z };
              const safe = clearBoom({ distance: 0, elevation: 0 }, pose.target, az, reach, blocked, EXPLORE_ELEVATION, pivot);
              const final = explorePose(makeViewPose(), feet, turned, safe.distance, EXPLORE_FOV, safe.elevation);
              const lens = final.target.clone().addScaledVector(final.direction, final.distance);
              total++;
              expect(safe.distance).toBeGreaterThanOrEqual(BOOM_MIN_DISTANCE);
              expect(Number.isFinite(lens.x + lens.y + lens.z)).toBe(true);
              if (safe.distance === BOOM_MIN_DISTANCE) {
                squeezed++;
                continue;
              }
              const where = `${world} ${door.id} yaw ${k} reach ${reach} d ${safe.distance.toFixed(2)} at ${lens.toArray().map((v) => v.toFixed(2))}`;
              expect(blocked(lens.x, lens.z, lens.y), where).toBe(false);
              expect(obstacleAt(list, lens.x, lens.z, lens.y), where).toBe(false);
            }
      } finally {
        setBoomObstacles([]);
      }
      // Squeezed (player hidden, whiskers turn away) only where a door's
      // padded footprint wraps the spot from behind.
      expect(squeezed / total).toBeLessThan(0.45);
    });
});

describe("springs", () => {
  const run = (from: number, to: number, seconds: number, fps: number) => {
    const s = { value: from, velocity: 0 };
    for (let t = 0; t < seconds - 1e-9; t += 1 / fps) stepBoomSpring(s, to, 1 / fps);
    return s.value;
  };
  it("pulls in within 1% in 0.08 s and lets out in 0.45 s, frame-rate independent", () => {
    for (const fps of [30, 144]) {
      expect(Math.abs(run(6, 2, BOOM_PULL_SECONDS + 1 / fps, fps) - 2)).toBeLessThan(0.04 * 1.5);
      expect(Math.abs(run(2, 6, BOOM_SPRING_SECONDS + 1 / fps, fps) - 6)).toBeLessThan(0.04 * 1.5);
    }
  });
});

describe("walk look", () => {
  it("follows the cursor only outside the dead zone, monotonic and capped", () => {
    expect(followRate(0, true)).toBe(0);
    expect(followRate(0.13, true)).toBe(0);
    expect(followRate(0.5, false)).toBe(0);
    expect(followRate(0.9, false)).toBeGreaterThan(0);
    let previous = 0;
    for (let u = 0.15; u <= 1; u += 0.05) {
      const r = followRate(u, true);
      expect(r).toBeGreaterThan(previous);
      previous = r;
    }
    expect(followRate(1, false)).toBeCloseTo(1.8, 9);
    expect(followRate(1, true)).toBeCloseTo(2.3, 9);
    expect(followRate(-1, true, 2)).toBeCloseTo(-4.6, 9);
    // Walking with the cursor at 80% across: the plan's 1.0–1.6 rad/s.
    expect(followRate(0.6, true)).toBeGreaterThanOrEqual(1);
    expect(followRate(0.6, true)).toBeLessThanOrEqual(1.6);
  });
  it("follow-assist turns toward the walking heading, never when walking at the camera", () => {
    walkLookReset(1);
    // Walking away from a camera at yaw 0 (its azimuth is the heading + π).
    for (let i = 0; i < 600; i++) stepWalkLook(1 / 60, 0, true, base - Math.PI, base);
    expect(walkLook.yaw).toBeCloseTo(0, 1);
    walkLookReset(0);
    // Toward the camera: no turn at all.
    for (let i = 0; i < 120; i++) stepWalkLook(1 / 60, 0, true, base, base);
    expect(walkLook.yaw).toBe(0);
    walkLookReset(0);
    walkLook.idle = 0;
    for (let i = 0; i < Math.floor(WALK_ASSIST_AFTER * 60) - 2; i++) stepWalkLook(1 / 60, 0, true, base + 2.5, base);
    expect(walkLook.yaw).toBe(0);
  });
  it("keys turn with a short ramp (J turns left: + yaw)", () => {
    walkLookReset(0);
    stepWalkLook(0.05, 1, false, 0, base);
    const early = walkLook.yaw;
    for (let i = 0; i < 30; i++) stepWalkLook(0.05, 1, false, 0, base);
    expect(early).toBeGreaterThan(0);
    expect(walkLook.keyRate).toBeCloseTo(1.9, 6);
    walkLookReset(0);
  });
  it("reads preferences defensively and clamps old saved distances", () => {
    expect(parseLookPrefs("{bad")).toEqual({ mode: "follow", sensitivity: 1, invert: false });
    expect(parseLookPrefs(JSON.stringify({ mode: "spin", sensitivity: 9, invert: "yes" }))).toEqual({
      mode: "follow",
      sensitivity: 2,
      invert: false,
    });
    expect(parseLookPrefs(JSON.stringify({ mode: "lock", sensitivity: 0.73, invert: true }))).toEqual({
      mode: "lock",
      sensitivity: 0.7,
      invert: true,
    });
    expect(clampExploreDistance(16)).toBe(12);
    expect(shoulderWeight(BOOM_MIN_DISTANCE)).toBe(0);
  });
});
