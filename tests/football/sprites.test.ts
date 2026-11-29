import { describe, expect, it } from "vitest";
import { CELL, FLAT, FRAMES, SPRITE_H, SPRITE_W, spriteRows } from "../../src/game/scenes/football/sprites";

describe("sprites", () => {
  it("every frame has the right size and only known palette letters", () => {
    for (const f of FRAMES) {
      const rows = spriteRows(f);
      const flat = FLAT.has(f);
      expect(rows).toHaveLength(flat ? CELL : SPRITE_H);
      for (const r of rows) {
        expect(r).toHaveLength(flat ? CELL : SPRITE_W);
        expect(r).toMatch(/^[.KHhTFSJjWPpB]+$/);
      }
    }
  });
  it("every frame the view asks for exists", async () => {
    const src = (await import("node:fs")).readFileSync("src/game/scenes/football/view.ts", "utf8");
    for (const m of src.matchAll(/"((?:idle|run|back|throw|cheer)\d|catch|juke|dive|down|tackle)"/g)) expect(FRAMES).toContain(m[1]);
  });
});
