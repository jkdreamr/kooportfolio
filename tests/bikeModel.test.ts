import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { canStand } from "../src/game/core/world";
import { WORLD_IDS } from "../src/game/core/worlds";
import { BARS, BIKE, bikeParts, pedalAt, restParts, type BikeVariant } from "../src/game/world/bike/bikeModel";
import { CYCLE_LOOPS, CYCLISTS } from "../src/game/core/hanRiver";
import { BikeLayout, type BikeMeshes } from "../src/game/world/bike/bikeMeshes";
import { CYCLIST_LIMBS, CYCLIST_SCALE, ankleAt, layoutCyclists, poseCyclists, solveLimb } from "../src/game/world/bike/cyclists";
import { bikeRacks } from "../src/game/world/bike/racks";

const AVATAR = 1.25;
const VARIANTS: BikeVariant[] = ["campus", "city", "road"];
// Triangles per instance: unit box, 8-sided cylinder, torus 4 × 16 / 4 × 10.
const TRIS = { box: 12, cyl: 32, torus: { high: 128, low: 80 } } as const;

describe("bicycle model", () => {
  it("has two equal, thin wheels in line, 0.78 apart", () => {
    expect(BIKE.rearAxle[0]).toBe(0);
    expect(BIKE.frontAxle[0]).toBe(0);
    expect(BIKE.frontAxle[2] - BIKE.rearAxle[2]).toBeCloseTo(0.78, 6);
    expect(BIKE.rearAxle[1]).toBe(BIKE.frontAxle[1]);
    for (const variant of VARIANTS) {
      const tyres = bikeParts(variant, "high", "#888888").front.filter((p) => p.geo === "torus");
      expect(tyres[0].s[0]).toBe(BIKE.wheelR);
      // Tube radius 0.064 of the unit torus, scaled: section ≤ 0.04 across.
      expect(2 * 0.064 * tyres[0].s[0]).toBeLessThanOrEqual(0.04);
    }
  });
  it("is bicycle-sized next to the avatar", () => {
    const length = BIKE.frontAxle[2] - BIKE.rearAxle[2] + 2 * BIKE.wheelR;
    expect(length / AVATAR).toBeGreaterThanOrEqual(0.95);
    expect(length / AVATAR).toBeLessThanOrEqual(1.1);
    expect(BIKE.saddleY).toBeLessThan(BIKE.hipY + 0.1);
    for (const v of VARIANTS) expect(BARS[v].grip[1]).toBeGreaterThan(BIKE.saddleY + 0.1);
  });
  it("puts the pedals 180° apart at crank length", () => {
    const bb = new THREE.Vector3(0, BIKE.bb[1], BIKE.bb[2]);
    for (let i = 0; i < 16; i++) {
      const b = (i / 16) * Math.PI * 2;
      const r = pedalAt(b, 1),
        l = pedalAt(b, -1);
      expect(Math.hypot(r.y - bb.y, r.z - bb.z)).toBeCloseTo(BIKE.crank, 6);
      expect(r.y - bb.y).toBeCloseTo(-(l.y - bb.y), 6);
      expect(r.z - bb.z).toBeCloseTo(-(l.z - bb.z), 6);
    }
  });
  it("stays inside the per-bike budget on each tier", () => {
    for (const variant of VARIANTS)
      for (const tier of ["high", "low"] as const) {
        const parts = restParts(bikeParts(variant, tier, "#888888"));
        const tris = parts.reduce((n, p) => n + (p.geo === "torus" ? TRIS.torus[tier] : TRIS[p.geo]), 0);
        expect(parts.length).toBeLessThanOrEqual(tier === "high" ? 60 : 45);
        expect(tris).toBeLessThanOrEqual(1500);
      }
  });
  it("carries no text or brand marks: plain colours only", () => {
    for (const variant of VARIANTS)
      for (const p of restParts(bikeParts(variant, "high", "#888888"))) expect(p.c).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("bike racks", () => {
  for (const world of WORLD_IDS)
    it(`${world}: parked bikes sit in their rack's solid and do not overlap`, () => {
      const { bikes } = bikeRacks(world);
      expect(bikes.length).toBeGreaterThan(0);
      expect(bikes.length).toBeLessThanOrEqual(14);
      for (const bike of bikes) {
        const s = Math.sin(bike.heading),
          c = Math.cos(bike.heading);
        // Wheel ends, axles, centre, centre ± 0.22 sideways.
        const local = [
          [0, BIKE.frontAxle[2] + BIKE.wheelR - 0.02],
          [0, BIKE.rearAxle[2] - BIKE.wheelR + 0.02],
          [0, BIKE.frontAxle[2]],
          [0, BIKE.rearAxle[2]],
          [0, 0],
          [0.2, 0.3],
          [-0.2, 0.3],
        ];
        for (const [lx, lz] of local) {
          const x = bike.x + lx * c + lz * s,
            z = bike.z - lx * s + lz * c;
          expect(canStand(x, z, world), `${bike.id} (${x.toFixed(2)}, ${z.toFixed(2)})`).toBe(false);
        }
      }
      for (let i = 0; i < bikes.length; i++)
        for (let j = i + 1; j < bikes.length; j++)
          expect(Math.hypot(bikes[i].x - bikes[j].x, bikes[i].z - bikes[j].z)).toBeGreaterThanOrEqual(0.49);
    });
});

describe("river cyclists", () => {
  it("keep feet on the pedals and hands on the grips", () => {
    const { HIP, SHOULDER, THIGH, SHIN, UPPER, FORE, ANKLE } = CYCLIST_LIMBS;
    const ankle = new THREE.Vector3(),
      pedal = new THREE.Vector3(),
      knee = new THREE.Vector3();
    for (const side of [1, -1] as const) {
      const hip = new THREE.Vector3(side * HIP[0], HIP[1], HIP[2]);
      for (let i = 0; i < 32; i++) {
        const b = (i / 32) * Math.PI * 2;
        ankleAt(b, side, ankle);
        pedalAt(b, side, pedal);
        expect(ankle.distanceTo(pedal) - ANKLE).toBeLessThan(0.01);
        solveLimb(hip, ankle, THIGH, SHIN, new THREE.Vector3(0, 0.35, 1), knee);
        // Reachable at every angle: both bones keep their length (the foot
        // lands on the pedal), and the knee keeps a bend at the bottom.
        expect(Math.abs(knee.distanceTo(hip) - THIGH)).toBeLessThan(1e-6);
        expect(Math.abs(knee.distanceTo(ankle) - SHIN)).toBeLessThan(1e-6);
        expect(hip.distanceTo(ankle)).toBeLessThanOrEqual(0.97 * (THIGH + SHIN));
        expect(knee.z).toBeGreaterThan(hip.z);
      }
      const shoulder = new THREE.Vector3(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      const grip = new THREE.Vector3(side * BARS.road.grip[0], BARS.road.grip[1], BARS.road.grip[2]);
      const elbow = solveLimb(shoulder, grip, UPPER, FORE, new THREE.Vector3(side * 0.7, -0.6, -0.3), new THREE.Vector3());
      expect(Math.abs(elbow.distanceTo(grip) - FORE)).toBeLessThan(1e-6);
      expect(shoulder.distanceTo(grip)).toBeLessThan(0.98 * (UPPER + FORE));
    }
  });
});

describe("every river cyclist rides a bike", () => {
  it("draws each rider on its own bike: seated over it, feet on its pedals, wheels on the lane", () => {
    for (const tier of ["high", "low"] as const) {
      const layout = new BikeLayout();
      const riders = layoutCyclists(layout, tier);
      expect(riders).toHaveLength(CYCLISTS.length);
      const store = { box: [] as THREE.Matrix4[], cyl: [] as THREE.Matrix4[], torus: [] as THREE.Matrix4[] };
      const fake = (geo: keyof typeof store) => ({ setMatrixAt: (i: number, m: THREE.Matrix4) => void (store[geo][i] = m.clone()) });
      const meshes = { box: fake("box"), cyl: fake("cyl"), torus: fake("torus") } as unknown as BikeMeshes;
      const at = (geo: keyof typeof store, i: number) => new THREE.Vector3().setFromMatrixPosition(store[geo][i]);
      // A minute of riding at 30 fps covers both lane ends of every loop.
      const loopLength = Math.max(...CYCLE_LOOPS.map((l) => 2 * (l.x1 - l.x0)));
      const seconds = loopLength / Math.min(...CYCLISTS.map((c) => c.speed));
      for (let t = 0; t < seconds; t += 1 / 3) {
        poseCyclists(meshes, riders, t, 1 / 30);
        for (const rider of riders) {
          const rear = at("torus", rider.bike.rear[0].index),
            front = at("torus", rider.bike.front[0].index);
          const pelvis = at("box", rider.bike.fixed[rider.bike.fixed.length - 3].index);
          // The wheelbase, at the drawn scale, and both tyres on the lane.
          expect(rear.distanceTo(front)).toBeCloseTo(0.78 * CYCLIST_SCALE, 2);
          for (const w of [rear, front]) expect(w.y).toBeGreaterThan(0.2 + BIKE.wheelR * CYCLIST_SCALE * 0.9);
          for (const w of [rear, front]) expect(w.y).toBeLessThan(0.2 + BIKE.wheelR * CYCLIST_SCALE + 0.01);
          // Seated between the wheels, above them.
          const mid = rear.clone().add(front).multiplyScalar(0.5);
          expect(Math.hypot(pelvis.x - mid.x, pelvis.z - mid.z)).toBeLessThan(0.3);
          expect(pelvis.y - mid.y).toBeGreaterThan(0.3);
          // Each shoe sits on its pedal.
          const [right, left] = rider.limbs;
          expect(at("box", right[2].index).distanceTo(at("box", rider.bike.pedals[0].index))).toBeLessThan(0.05);
          expect(at("box", left[2].index).distanceTo(at("box", rider.bike.pedals[1].index))).toBeLessThan(0.05);
        }
      }
    }
  });
});
