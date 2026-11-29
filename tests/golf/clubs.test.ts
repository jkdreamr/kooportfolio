import { describe, expect, it } from "vitest";
import { CLUBS } from "../../src/game/core/golf/clubs";
import { DEG, fly, launch } from "./helpers";

const bag = CLUBS.filter((c) => c.id !== "P");
const shots = bag.map((c) => ({ club: c, r: fly(launch(c.id)) }));

describe("golf bag (PLAN_GOLF §4.1)", () => {
  it("each club carries its table distance (±1.5 m)", () => {
    for (const { club, r } of shots) expect(Math.abs(r.carry - club.carry), club.name).toBeLessThanOrEqual(1.5);
  });
  it("carries fall down the bag with 8–22 m gaps", () => {
    for (let i = 1; i < shots.length; i++) {
      const gap = shots[i - 1].r.carry - shots[i].r.carry;
      expect(gap, `${shots[i - 1].club.name} → ${shots[i].club.name}`).toBeGreaterThanOrEqual(8);
      expect(gap).toBeLessThanOrEqual(22);
    }
  });
  it("apex heights are plausible", () => {
    const apex = (id: string) => shots.find((s) => s.club.id === id)!.r.apex;
    expect(apex("D")).toBeGreaterThanOrEqual(22);
    expect(apex("D")).toBeLessThanOrEqual(32);
    for (const id of ["PW", "GW"]) {
      expect(apex(id)).toBeGreaterThanOrEqual(20);
      expect(apex(id)).toBeLessThanOrEqual(30);
    }
    for (const id of ["SW", "LW"]) {
      expect(apex(id)).toBeGreaterThanOrEqual(13);
      expect(apex(id)).toBeLessThanOrEqual(26);
    }
  });
  it("landing angle rises from driver to lob wedge", () => {
    for (let i = 1; i < shots.length; i++) expect(shots[i].r.landAngle, shots[i].club.name).toBeGreaterThan(shots[i - 1].r.landAngle);
    expect(shots[0].r.landAngle / DEG).toBeGreaterThan(30);
    expect(shots[shots.length - 1].r.landAngle / DEG).toBeLessThan(60);
  });
  it("meter power maps to carry: 25/50/75% within 7% of the full carry", () => {
    for (const c of ["D", "7i", "PW", "SW"] as const) {
      const full = fly(launch(c)).carry;
      for (const p of [0.25, 0.5, 0.75]) {
        const carry = fly(launch(c, "full", { power: p })).carry;
        expect(Math.abs(carry / full - p), `${c} at ${p}`).toBeLessThan(0.07);
      }
    }
  });
  it("shot types carry their share: punch 85%, pitch 55%, chip 28%, flop 75%", () => {
    const share = (club: "7i" | "SW", type: "punch" | "pitch" | "chip" | "flop") => fly(launch(club, type)).carry / fly(launch(club)).carry;
    expect(share("7i", "punch")).toBeCloseTo(0.85, 1);
    expect(share("SW", "pitch")).toBeCloseTo(0.55, 1);
    expect(share("SW", "chip")).toBeCloseTo(0.28, 1);
    expect(share("SW", "flop")).toBeCloseTo(0.75, 1);
    // Punch flies lower than full; flop higher than full.
    expect(fly(launch("7i", "punch")).apex).toBeLessThan(fly(launch("7i")).apex * 0.7);
    expect(fly(launch("SW", "flop")).landAngle).toBeGreaterThan(fly(launch("SW")).landAngle);
  });
});
