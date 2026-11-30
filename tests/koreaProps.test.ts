import { describe, expect, it, vi } from "vitest";
import { canStand, landmarkActionAt } from "../src/game/core/world";
import { outdoorSeats } from "../src/game/core/seatPlaces";
import { workoutStationAt } from "../src/game/core/workoutStations";
import { WORLD_IDS } from "../src/game/core/worlds";
import { foodStallAt } from "../src/game/world/korea/food/stalls";
import { KOREA_PROPS, koreaPropItems, plazaFx } from "../src/game/world/korea/koreaProps";
import { useGame } from "../src/game/core/store";

vi.mock("../src/game/core/audio/cues", () => ({ cue: () => {} }));

/** Korea's props answer K: each has a prompt, a handler that says or does
 * something, and a spot you can stand at that no other prompt claims. */
describe("interactables per island", () => {
  it("every island has seats to use; Korea adds its props", () => {
    for (const world of WORLD_IDS) expect(outdoorSeats(world).length, world).toBeGreaterThan(2);
    expect(KOREA_PROPS.length).toBeGreaterThanOrEqual(20);
  });

  it.each(koreaPropItems().map((item) => [item.id, item] as const))("%s has a prompt and a handler, in reach of where you stand", (id, item) => {
    expect(item.label.length).toBeGreaterThan(2);
    expect(typeof item.verb === "string" ? item.verb : item.verb()).not.toBe("");
    expect(typeof item.use).toBe("function");
    // Something you can stand on within its reach.
    let standable = false;
    for (let a = 0; a < 16 && !standable; a++)
      for (const r of [0, 0.6, 1.2]) if (canStand(item.x + Math.cos(a * 0.4) * r, item.z + Math.sin(a * 0.4) * r, "korea")) standable = true;
    expect(standable, id).toBe(true);
    // Not on top of another K prompt.
    expect(workoutStationAt(item.x, item.z), id).toBeUndefined();
    expect(foodStallAt(item.x, item.z), id).toBeUndefined();
    expect(landmarkActionAt(item.x, item.z, "korea"), id).toBe("");
    // Using it says or does something.
    useGame.setState({ notice: "" });
    const before = JSON.stringify(plazaFx);
    item.use();
    expect(useGame.getState().notice !== "" || JSON.stringify(plazaFx) !== before, id).toBe(true);
  });

  it("no two props share a spot", () => {
    const items = koreaPropItems();
    for (const a of items) for (const b of items) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} ${b.id}`).toBeGreaterThan(0.8);
  });
});
