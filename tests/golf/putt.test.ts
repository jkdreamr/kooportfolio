import { describe, expect, it } from "vitest";
import { simulate } from "../../src/game/core/golf/simulate";
import { flatField } from "../../src/game/core/golf/terrain";
import { CUP_CAPTURE, CUP_RADIUS, cupCaptures, stimpDecel } from "../../src/game/core/golf/ground";
import { FOOTHILLS } from "./helpers";

const putt = (d: number, speed: number, offset = 0, slope: [number, number] = [0, 0]) =>
  simulate(flatField(FOOTHILLS, "green", slope, [offset, -d]), 0, 0, { speed, angle: 0, dir: 0, spin: 0, tilt: 0, roll: true });
const paceFor = (d: number) => Math.sqrt(2 * stimpDecel(FOOTHILLS.greenStimp) * d);

describe("golf putting (PLAN_GOLF §4.4, §4.7)", () => {
  it("the cup captures at dead centre up to the capture speed and not above", () => {
    expect(cupCaptures(CUP_CAPTURE - 0.01, 0)).toBe(true);
    expect(cupCaptures(CUP_CAPTURE + 0.01, 0)).toBe(false);
    expect(cupCaptures(0.5, CUP_RADIUS * 1.01)).toBe(false);
  });
  it("a firm putt at the edge lips out", () => {
    const r = putt(3, paceFor(3 + 2.5), CUP_RADIUS * 0.85);
    expect(r.outcome).toBe("rest");
    expect(r.events.some((e) => e.kind === "lip")).toBe(true);
  });
  it("the break follows the downhill side", () => {
    // Ground falls toward +x: a putt aimed straight drifts right.
    const r = simulate(flatField(FOOTHILLS, "green", [-0.02, 0]), 0, 0, { speed: paceFor(6), angle: 0, dir: 0, spin: 0, tilt: 0, roll: true });
    expect(r.rest.x).toBeGreaterThan(0.15);
  });
  it("a putt paced to finish 0.4 m past holes from 1, 3 and 6 m on a flat green", () => {
    for (const d of [1, 3, 6]) expect(putt(d, paceFor(d + 0.4)).outcome, `${d} m`).toBe("holed");
  });
});
