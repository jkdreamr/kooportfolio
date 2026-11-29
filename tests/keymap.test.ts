import { describe, expect, it } from "vitest";
import { glyph, held, is, KEYMAP, WALK_LOOK_KEYS, type Action } from "../src/game/core/keymap";

const actions = Object.keys(KEYMAP) as Action[];
const clash = (set: Action[]) => {
  const seen = new Map<string, Action>();
  const out: string[] = [];
  for (const a of set)
    for (const k of KEYMAP[a]) {
      if (seen.has(k)) out.push(`${k}: ${seen.get(k)} + ${a}`);
      seen.set(k, a);
    }
  return out;
};

describe("keymap", () => {
  it("binds no key to two actions that are live together", () => {
    // The world: walking, sprint, act, use, drop, look (Q/E "free" only when idle).
    expect(clash(["up", "down", "left", "right", "sprint", "act", "interact", "drop", "lookLeft", "lookRight"])).toEqual([]);
    expect(clash(["up", "down", "left", "right", "lookLeftFree", "lookRightFree", "lookLeft", "lookRight"])).toEqual([]);
    // In a game: moves, the left / right option and the 1-2-3 picks.
    expect(clash(["up", "down", "left", "right", "sprint", "act", "optionPrev", "optionNext", "pick1", "pick2", "pick3"])).toEqual([]);
  });

  it("puts every action under a key and every hint under a glyph", () => {
    for (const a of actions) {
      expect(KEYMAP[a].length).toBeGreaterThan(0);
      expect(glyph(a, false)).toMatch(/^\S+$/);
      expect(glyph(a, true)).toMatch(/^\S+$/);
    }
    expect(glyph("act", false)).toBe("Space");
  });

  it("keeps the old keys as aliases and reads keys case-blind", () => {
    expect(is("interact", "k")).toBe(true);
    expect(is("interact", "E")).toBe(true);
    expect(is("drop", "u")).toBe(true);
    expect(is("drop", "q")).toBe(true);
    expect(is("interact", "enter")).toBe(false);
    expect(held("lookLeft", new Set(["j"]))).toBe(true);
    expect(held("lookLeft", new Set(["q"]))).toBe(false);
    expect(WALK_LOOK_KEYS).toEqual({ left: ["j"], right: ["l"] });
  });

  it("shows the right hand to a WASD walker and E/Q to an arrow walker", () => {
    expect([glyph("interact", false), glyph("drop", false), glyph("optionPrev", false)]).toEqual(["K", "U", "J"]);
    expect([glyph("interact", true), glyph("drop", true), glyph("optionPrev", true)]).toEqual(["E", "Q", "Q"]);
    expect(glyph("pick1", true)).toBe("1");
  });

  it("takes another key set (local versus) through the same helpers", () => {
    const p2 = { ...KEYMAP, interact: ["enter"] };
    expect(is("interact", "Enter", p2)).toBe(true);
    expect(is("interact", "k", p2)).toBe(false);
    expect(glyph("interact", false, p2)).toBe("Enter");
  });
});
