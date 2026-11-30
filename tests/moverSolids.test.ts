import { describe, expect, it } from "vitest";
import { BIKE_CLEARANCE, NPC_CLEARANCE, cyclists, pushFromMovers } from "../src/game/core/moverSolids";
import { createNpcActors } from "../src/game/core/npcs";
import { roomFurnitureSolids } from "../src/game/scenes/roomFurniture";
import { moveInterior, setRoomExtraSolids, setRoomSolids } from "../src/game/core/houseRooms";

describe("walkers push the avatar out", () => {
  it("steps out of a villager's circle and ignores far ones", () => {
    const [npc] = createNpcActors();
    npc.pose = "stand";
    npc.posture = 0;
    const [x, z] = pushFromMovers(npc.x + 0.2, npc.z, [npc], false);
    expect(Math.hypot(x - npc.x, z - npc.z)).toBeCloseTo(NPC_CLEARANCE, 5);
    const far = pushFromMovers(npc.x + 3, npc.z, [npc], false);
    expect(far[0]).toBeCloseTo(npc.x + 3, 5);
  });
  it("pushes off a bike's whole length (capsule), not only its middle", () => {
    cyclists.n = 1;
    cyclists.x[0] = 10;
    cyclists.z[0] = 5;
    cyclists.heading[0] = Math.PI / 2; // east
    const [x, z] = pushFromMovers(10.7, 5.1, [], true);
    expect(Math.hypot(x - 10.7, z - 5.1)).toBeGreaterThan(0);
    expect(z).toBeCloseTo(5 + BIKE_CLEARANCE, 1);
    cyclists.n = 0;
  });
});

describe("kappa's pong table", () => {
  it("is solid", () => {
    expect(roomFurnitureSolids("kappa").some((s) => s.x === 6 && s.z === 6 && s.hw > 1.5 && s.hd > 2.9)).toBe(true);
    setRoomSolids("kappa", roomFurnitureSolids("kappa"));
    const [x, z] = moveInterior("kappa", 3.6, 6, 2, 0);
    expect(x).toBeLessThan(4.6);
    expect(z).toBeCloseTo(6, 1);
    setRoomSolids("kappa", null);
    setRoomExtraSolids("kappa", null);
  });
});
