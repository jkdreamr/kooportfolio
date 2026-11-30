import { describe, expect, it } from "vitest";
import {
  applyUse,
  bestUse,
  carriedIn,
  destinations,
  drop,
  dropExpired,
  DROP_RETURN_SECONDS,
  handsFull,
  pickUp,
  purposeOf,
  QUESTS,
  questStamps,
  spotOf,
  DROP_REST,
  dropGroundY,
  ITEM_NAMES,
  KIND_WORLD,
} from "../src/game/core/carry";
import { freshActivities, stepRegionalActivity } from "../src/game/core/regionalActivities";
import { POND } from "../src/game/core/pond";
import { isStampId } from "../src/game/core/passport";

describe("carry", () => {
  it("knows what is in your hands, per world", () => {
    const s = { ...freshActivities(), basket: 2, books: 1, bowl: true };
    expect(carriedIn("home", s)?.kind).toBe("basket");
    expect(carriedIn("stanford", s)?.kind).toBe("book");
    expect(carriedIn("korea", s)?.kind).toBe("ramen");
    expect(carriedIn("home", freshActivities())).toBeNull();
  });

  it("points each item at its destination", () => {
    expect(destinations({ kind: "book", count: 1, parcel: null })[0]).toEqual(spotOf("bookdrop"));
    expect(destinations({ kind: "parcel", count: 1, parcel: 2 })[0]).toEqual(spotOf("parcel-2"));
  });

  it("one kind at a time", () => {
    const s = { ...freshActivities(), basket: 1 };
    expect(handsFull("home", s, "postbox")).toBe(true);
    expect(handsFull("home", s, "harvest-1")).toBe(false);
    expect(handsFull("home", s, "produce")).toBe(false);
  });

  it("every item has exactly one best use, or a reason", () => {
    const s = { ...freshActivities(), basket: 1, parcel: 0, bowl: true, books: 2 };
    for (const [world, kind] of [
      ["home", "basket"],
      ["home", "parcel"],
      ["korea", "ramen"],
      ["stanford", "book"],
    ] as const) {
      const c = { kind, count: 1, parcel: kind === "parcel" ? 0 : null };
      const away = bestUse(world, c, s, 500, 500, 0);
      expect(away.label.length).toBeGreaterThan(0);
      if (away.disabled) expect(away.reason).toBeTruthy();
      const [x, z] = destinations(c)[0];
      const there = bestUse(world, c, s, x, z, 0);
      expect(there.action).toBe("give");
    }
    const ducks = bestUse("home", { kind: "basket", count: 1, parcel: null }, s, POND.x + 4, POND.z, 0);
    expect(ducks).toMatchObject({ action: "feed-ducks" });
    expect(ducks.disabled).toBeFalsy();
    expect(applyUse(s, "feed-ducks").basket).toBe(0);
    expect(applyUse(s, "eat").bowl).toBe(false);
  });

  it("drop and pick up keep the item", () => {
    const s = { ...freshActivities(), books: 2 };
    const out = drop("stanford", s, 3, 4, 10);
    expect(out.play.books).toBe(0);
    expect(out.dropped).toMatchObject({ kind: "book", count: 2, x: 3, z: 4 });
    expect(pickUp("stanford", out.play, out.dropped!).books).toBe(2);
    expect(dropExpired(out.dropped!, 10 + DROP_RETURN_SECONDS - 1)).toBe(false);
    expect(dropExpired(out.dropped!, 10 + DROP_RETURN_SECONDS)).toBe(true);
  });

  it("quests ink real stamps once their goal is met", () => {
    for (const q of QUESTS) expect(isStampId(q.stamp)).toBe(true);
    let s = freshActivities();
    expect(questStamps(s)).toEqual([]);
    for (let i = 0; i < 3; i++) {
      s = stepRegionalActivity(s, "book-" + i as never, 0);
    }
    s = stepRegionalActivity(s, "bookdrop", 0);
    expect(questStamps(s)).toContain("stanford.books");
    const c = { kind: "book" as const, count: 1, parcel: null };
    expect(purposeOf("stanford", c, { ...s, books: 1, booksReturned: 1 }, () => false)).toMatch(/Overdue 1\/3/);
    expect(purposeOf("stanford", c, s, () => true)).toBe("Return to the book drop");
  });
});

describe("dropped things rest visibly on the ground", () => {
  it("every carry kind has a ground model, resting on the walker's ground", () => {
    for (const kind of Object.keys(ITEM_NAMES) as (keyof typeof ITEM_NAMES)[]) {
      const rest = DROP_REST[kind];
      expect(rest, kind).toBeDefined();
      expect(rest.lift, kind).toBeGreaterThanOrEqual(0);
      expect(rest.scale, kind).toBeGreaterThan(0);
      // Small food sits on something you can see from the high camera.
      if (kind === "snack" || kind === "ramen") expect(rest.under, kind).not.toBe("none");
      // It belongs to a world, and rests on (not under) that world's paving
      // where it is dropped (the plaza, the market, a raised floor).
      const world = KIND_WORLD[kind];
      for (const [x, z] of [[0, 3], [32, -14], [-18.8, 5.6]] as const) expect(dropGroundY(x, z, world)).toBeGreaterThanOrEqual(0.215);
    }
  });
  it("drops and picks up every kind", () => {
    const hands = { basket: { basket: 2 }, parcel: { parcel: 1 }, ramen: { bowl: true }, snack: { snack: 3 }, book: { books: 2 } } as const;
    for (const [kind, held] of Object.entries(hands)) {
      const world = KIND_WORLD[kind as keyof typeof KIND_WORLD];
      const out = drop(world, { ...freshActivities(), ...held }, 1, 2, 10);
      expect(out.dropped?.kind, kind).toBe(kind);
      expect(carriedIn(world, out.play), kind).toBeNull();
      expect(carriedIn(world, pickUp(world, out.play, out.dropped!))?.kind, kind).toBe(kind);
    }
  });
});
