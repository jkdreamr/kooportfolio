import { describe, expect, it } from "vitest";
import { contactTime, idleMeter, meterCancel, meterPress, meterTick, meterValue, NO_PRESS_CONTACT, windowFactor } from "../../src/game/core/golf/shot";
import { fly, launch } from "./helpers";

const swing = (times: number[], step: number) => {
  let m = idleMeter(1, 100, false);
  let t = 0;
  for (const press of times) {
    // Frames tick the meter between presses; presses carry their own stamps.
    while (t + step < press) {
      t += step;
      m = meterTick(m, t);
    }
    m = meterPress(m, press);
  }
  for (let k = 0; k < 400 && m.phase !== "done"; k++) {
    t += step;
    m = meterTick(m, t);
  }
  return m;
};

describe("golf swing meter (PLAN_GOLF §4.2)", () => {
  it("is frame-rate independent: time stamps, not frames", () => {
    const a = swing([1000, 1800, 2620], 1000 / 30),
      b = swing([1000, 1800, 2620], 1000 / 120);
    expect(a.power).toBeCloseTo(b.power, 9);
    expect(a.contact).toBeCloseTo(b.contact, 9);
  });
  it("press 2 at each tick sets that power; the bar returns at the same speed", () => {
    for (const p of [0.25, 0.5, 0.75, 1]) {
      const m = meterPress(meterPress(idleMeter(1, 100, false), 0), p * 1000);
      expect(m.power).toBeCloseTo(p, 9);
      expect(meterValue(m, p * 1000 + 100)).toBeCloseTo(p - 0.1, 9);
      // Pressing on the line is flush.
      expect(meterPress(m, contactTime(m, 0)).contact).toBeCloseTo(0, 9);
    }
  });
  it("no press 2 is an overswing: 110% and a 0.6× window", () => {
    let m = meterPress(idleMeter(1, 100, false), 0);
    m = meterTick(m, 1150);
    expect(m.phase).toBe("down");
    expect(m.power).toBeCloseTo(1.1, 9);
    const late = meterPress(m, contactTime({ ...m, window: 100 / 0.6 }, 0) + 60);
    expect(late.contact).toBeCloseTo(1, 6);
  });
  it("no press 3 gives a contact of 1.6", () => {
    const m = swing([0, 700], 16);
    expect(m.missed).toBe(true);
    expect(m.contact).toBe(NO_PRESS_CONTACT);
  });
  it("a relaxed bar takes 1.4 s and keeps the same share of its sweep as the window", () => {
    let m = meterPress(meterPress(idleMeter(1.4, 100, false), 0), 700);
    expect(m.power).toBeCloseTo(0.5, 9);
    m = meterPress(m, contactTime(m, 0.5));
    expect(m.contact).toBeCloseTo(0.5, 9);
  });
  it("windows per lie", () => {
    expect(windowFactor({ surface: "tee", up: 0, side: 0 }, "D", false)).toBe(1.1);
    expect(windowFactor({ surface: "fairway", up: 0, side: 0 }, "7i", false)).toBe(1);
    expect(windowFactor({ surface: "firstCut", up: 0, side: 0 }, "7i", false)).toBe(0.95);
    expect(windowFactor({ surface: "rough", up: 0, side: 0 }, "7i", false)).toBe(0.8);
    expect(windowFactor({ surface: "deep", up: 0, side: 0 }, "7i", false)).toBe(0.6);
    expect(windowFactor({ surface: "bunker", up: 0, side: 0 }, "7i", false)).toBe(0.7);
    expect(windowFactor({ surface: "bunker", up: 0, side: 0 }, "SW", true)).toBe(0.9);
  });
  it("early pulls left and late pushes right (right-hander); flush is straight", () => {
    expect(fly(launch("7i", "full", { contact: -0.7 })).rest.x).toBeLessThan(-3);
    expect(fly(launch("7i", "full", { contact: 0.7 })).rest.x).toBeGreaterThan(3);
    expect(Math.abs(fly(launch("7i", "full", { contact: 0.18 })).rest.x)).toBeLessThan(0.01);
    expect(Math.abs(fly(launch("7i", "full", { contact: -0.18 })).rest.x)).toBeLessThan(0.01);
  });
  it("mishits beyond the window: thin runs low, fat comes up short", () => {
    const flush = fly(launch("7i"));
    const thin = fly(launch("7i", "full", { contact: 1.3 }));
    const fat = fly(launch("7i", "full", { contact: -1.3 }));
    expect(thin.apex).toBeLessThan(flush.apex * 0.7);
    expect(fat.carry).toBeLessThan(flush.carry * 0.65);
    expect(fat.carry).toBeGreaterThan(flush.carry * 0.35);
  });
  it("cancel before press 2 puts the club down; after press 2 the shot is committed", () => {
    const up = meterPress(idleMeter(1, 100, false), 0);
    expect(meterCancel(up).phase).toBe("idle");
    const down = meterPress(up, 600);
    expect(meterCancel(down).phase).toBe("down");
  });
  it("a putt takes two presses", () => {
    const m = meterPress(meterPress(idleMeter(1, 0, true), 0), 400);
    expect(m.phase).toBe("done");
    expect(m.power).toBeCloseTo(0.4, 9);
    expect(m.contact).toBe(0);
  });
});
