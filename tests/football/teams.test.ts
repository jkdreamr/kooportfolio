import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deltaE, DIVISIONS, HOME, kitFor, OPPONENTS, scheduleFor, DIVISION_RIVALS } from "../../src/game/core/football";

describe("teams", () => {
  it("31 opponents + the 49ers, unique ids and abbreviations", () => {
    expect(OPPONENTS).toHaveLength(31);
    const all = [HOME, ...OPPONENTS];
    expect(new Set(all.map((t) => t.id)).size).toBe(32);
    expect(new Set(all.map((t) => t.abbr)).size).toBe(32);
    for (const t of all) for (const h of [t.primary, t.secondary, t.trim]) expect(h).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("5–6 teams per tier; 4 per division (3 in the 49ers' own); easy and hard in every division", () => {
    for (let tier = 0; tier < 6; tier++) {
      const n = OPPONENTS.filter((t) => t.tier === tier).length;
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(6);
    }
    for (const d of DIVISIONS) {
      const ts = OPPONENTS.filter((t) => t.division === d);
      expect(ts).toHaveLength(d === HOME.division ? 3 : 4);
      expect(Math.min(...ts.map((t) => t.tier))).toBeLessThanOrEqual(2);
      if (d !== HOME.division) expect(Math.max(...ts.map((t) => t.tier))).toBeGreaterThanOrEqual(4);
    }
    expect(DIVISION_RIVALS.map((t) => [t.id, t.tier])).toEqual([["ari", 0], ["lar", 1], ["sea", 2]]);
  });
  it("kitFor: the two jerseys are always far apart (ΔE ≥ 28); clashes wear white", () => {
    const home = kitFor(HOME).jersey;
    for (const t of OPPONENTS) expect(deltaE(kitFor(t).jersey, home)).toBeGreaterThanOrEqual(28);
    for (const id of ["ari", "kc", "tb", "atl"]) expect(kitFor(OPPONENTS.find((t) => t.id === id)!).white).toBe(true);
    expect(kitFor(OPPONENTS.find((t) => t.id === "sea")!).white).toBe(false);
  });
  it("scheduleFor: deterministic, one team per tier, weeks 1–2 in the division, new draw each season", () => {
    for (let n = 0; n < 6; n++) {
      const a = scheduleFor(n);
      expect(a.map((t) => t.id)).toEqual(scheduleFor(n).map((t) => t.id));
      expect(a[0].division).toBe(HOME.division);
      expect(a[1].division).toBe(HOME.division);
      expect(a[0].id).not.toBe(a[1].id);
      for (let w = 2; w < 6; w++) expect(a[w].tier).toBe(w);
    }
    expect(scheduleFor(0).map((t) => t.id)).not.toEqual(scheduleFor(1).map((t) => t.id));
  });
  it("banned words: no league trophy or event names; the league's letters only in the one disclaimer", () => {
    const files = ["src/game/core/football/teams.ts", "src/game/scenes/football/board.ts", "src/game/scenes/football/hud.tsx", "src/game/scenes/football/FootballApp.tsx", "src/game/scenes/football/kick.ts", "src/game/scenes/football/view.ts"];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      const strings = [...text.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
      for (const s of strings) {
        expect(s).not.toMatch(/super\s*bowl|lombardi|pro\s*bowl/i);
        if (/\bNFL\b/.test(s)) expect(s).toBe("Fan-made. Not affiliated with or endorsed by the NFL or any team.");
      }
      // Type names may say NflTeam; no other spelling of the letters in code.
      expect(text.replace(/NflTeam/g, "").replace("endorsed by the NFL or any team", "")).not.toMatch(/\bNFL\b/);
    }
  });
});
