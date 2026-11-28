import { describe, expect, it } from "vitest";
import { LANDMARK_CARDS, landmarkCardAt } from "../src/game/core/landmarkHistory";
import { canWalk } from "../src/game/core/world";
import { LANDMARK_TEXT } from "../src/content/landmarkHistoryText";

describe("landmark history cards", () => {
  it("has unique ids and 3–5 plain sentences per card", () => {
    expect(new Set(LANDMARK_CARDS.map((c) => c.id)).size).toBe(LANDMARK_CARDS.length);
    for (const card of LANDMARK_CARDS) {
      const text = LANDMARK_TEXT[card.id] ?? [];
      expect(text.length, card.id).toBeGreaterThanOrEqual(3);
      expect(text.length, card.id).toBeLessThanOrEqual(5);
    }
  });
  it("puts every reading spot on walkable ground, offered from that spot", () => {
    for (const card of LANDMARK_CARDS) {
      expect(canWalk(card.p[0], card.p[1], card.world), card.id).toBe(true);
      expect(landmarkCardAt(card.world, card.p[0], card.p[1])?.id, card.id).toBe(card.id);
    }
  });
  it("has text for exactly the cards there are", () => {
    expect(Object.keys(LANDMARK_TEXT).sort()).toEqual(LANDMARK_CARDS.map((c) => c.id).sort());
  });
  it("offers nothing in another world", () => {
    const quad = LANDMARK_CARDS.find((c) => c.id === "main-quad")!;
    expect(landmarkCardAt("korea", quad.p[0], quad.p[1])?.world).not.toBe("stanford");
  });
});
