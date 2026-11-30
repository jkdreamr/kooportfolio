import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createGait, seatPose, stepGait } from "../src/game/world/character/locomotion";
import { solveJoints } from "../src/game/world/character/skeleton";
import { LOW_SEAT, SEAT_HIP, sitRootY } from "../src/game/core/seats";
import { villagers } from "../src/game/core/npcs";
import { outdoorSeats } from "../src/game/core/seatPlaces";
import { PICNIC_SEAT_Y } from "../src/game/core/koreaRiverSpots";

/** Joint heights of a figure drawn at `scale` seated on `top`. */
function seated(top: number, scale: number) {
  const pose = seatPose(stepGait(createGait(3), 1 / 60, 0, 0, 0, { still: true }), 1, top < LOW_SEAT);
  const base = new THREE.Matrix4().compose(new THREE.Vector3(0, sitRootY(top, scale), 0), new THREE.Quaternion(), new THREE.Vector3(scale, scale, scale));
  const j = solveJoints(pose, base);
  const y = (m: THREE.Matrix4) => m.elements[13];
  return { pelvis: y(j.pelvis), ankle: Math.min(y(j.ankleL), y(j.ankleR)) };
}

describe("seated figures rest on the seat", () => {
  const seats = villagers.flatMap((v) => Object.values(v.stops ?? {}).flatMap((s) => (s.seat ? [{ id: v.id, top: s.seat.height }] : [])));
  it("some villagers sit (benches, the picnic stools)", () => expect(seats.length).toBeGreaterThan(2));
  it.each(seats)("$id: hips on the seat top ($top) ± 2 cm", ({ top }) => {
    expect(Math.abs(seated(top, 0.67).pelvis - SEAT_HIP - top)).toBeLessThan(0.02);
  });
  it("the player on every outdoor seat: hips on the seat top ± 2 cm", () => {
    for (const world of ["home", "stanford", "korea"] as const)
      for (const seat of outdoorSeats(world)) expect(Math.abs(seated(seat.top, 0.65).pelvis - SEAT_HIP - seat.top), seat.id).toBeLessThan(0.02);
  });
  it("on a picnic stool the knees come up and the feet reach the mat", () => {
    // The mat's top is 0.245; the ankle joint stands a few centimetres up.
    const { ankle } = seated(PICNIC_SEAT_Y, 0.67);
    expect(ankle).toBeGreaterThan(0.2);
    expect(ankle).toBeLessThan(0.35);
  });
});
