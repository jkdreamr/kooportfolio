import { describe, expect, it } from "vitest";
import { CRUISE_SECONDS, cruiseProgress } from "../src/game/core/hanRiver";
import {
  HOME_SHOT,
  cruisePace,
  cruiseShot,
  filmHour,
  handBackHour,
  HAND_BACK,
  shotDirection,
  villageDuck,
  type Shot,
} from "../src/game/core/cruiseFilm";

const shot = (): Shot => ({ az: 0, el: 0, span: 0, raise: 0, lift: 0, rel: 0 });
const dir = () => ({ x: 0, y: 0, z: 0 });
const angle = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) * (180 / Math.PI);
const sAt = (u: number) => cruiseProgress(cruisePace(u));
const hourGap = (a: number, b: number) => Math.abs(((a - b + 36) % 24) - 12);

describe("cruise pacing", () => {
  it("is monotone, exact at both ends and gentle", () => {
    expect(cruisePace(0)).toBe(0);
    expect(cruisePace(CRUISE_SECONDS)).toBe(CRUISE_SECONDS);
    let last = 0;
    const du = CRUISE_SECONDS / 4000;
    for (let i = 1; i <= 4000; i++) {
      const v = cruisePace(i * du);
      const speed = (v - last) / du;
      expect(speed, `u=${i * du}`).toBeGreaterThan(0.6);
      expect(speed, `u=${i * du}`).toBeLessThan(1.4);
      last = v;
    }
  });
  it("is C1 (no steps in speed)", () => {
    const du = 0.01;
    let prev = (cruisePace(du) - cruisePace(0)) / du;
    for (let u = du; u < CRUISE_SECONDS - du; u += du) {
      const v = (cruisePace(u + du) - cruisePace(u)) / du;
      expect(Math.abs(v - prev), `u=${u}`).toBeLessThan(0.01);
      prev = v;
    }
  });
  it("lingers in the lantern field for at least 24 s", () => {
    let from = -1,
      to = -1;
    for (let u = 0; u <= CRUISE_SECONDS; u += 0.05) {
      const s = sAt(u);
      if (from < 0 && s >= 0.52) from = u;
      if (to < 0 && s >= 0.74) to = u;
    }
    expect(to - from).toBeGreaterThanOrEqual(24);
  });
});

describe("the camera rail", () => {
  it("moves slowly, stays off the vertical and frames steadily over the real timeline", () => {
    const a = shot(),
      b = shot(),
      da = dir(),
      db = dir();
    const n = 2000,
      du = CRUISE_SECONDS / n;
    let maxTurn = 0,
      maxSpan = 0;
    for (let i = 0; i < n; i++) {
      cruiseShot(sAt(i * du), a);
      cruiseShot(sAt((i + 1) * du), b);
      const turn = angle(shotDirection(a, da), shotDirection(b, db)) / du;
      const span = Math.abs(Math.log(b.span / a.span)) / du;
      maxTurn = Math.max(maxTurn, turn);
      maxSpan = Math.max(maxSpan, span);
      expect(a.el, `u=${i * du}`).toBeGreaterThanOrEqual(12);
      expect(a.el, `u=${i * du}`).toBeLessThanOrEqual(50);
      expect(angle(da, { x: 0, y: 1, z: 0 })).toBeGreaterThan(25);
      expect(a.span).toBeGreaterThanOrEqual(13);
    }
    expect(maxTurn).toBeLessThanOrEqual(16);
    expect(maxSpan).toBeLessThanOrEqual(0.09);
  });
  it("is C1 through every key", () => {
    const a = shot(),
      b = shot(),
      c = shot(),
      d1 = dir(),
      d2 = dir(),
      d3 = dir();
    for (let s = 0.002; s < 0.998; s += 0.001) {
      cruiseShot(s - 0.001, a);
      cruiseShot(s, b);
      cruiseShot(s + 0.001, c);
      const r1 = angle(shotDirection(a, d1), shotDirection(b, d2)),
        r2 = angle(d2, shotDirection(c, d3));
      expect(Math.abs(r2 - r1), `s=${s}`).toBeLessThan(0.05);
    }
  });
  it("ends on the village angle", () => {
    const end = cruiseShot(1, shot());
    expect(Math.abs(((end.az - HOME_SHOT.az + 540) % 360) - 180)).toBeLessThan(0.01);
    expect(end.el).toBeCloseTo(HOME_SHOT.el, 5);
    expect(end.span).toBeCloseTo(HOME_SHOT.span, 5);
  });
});

describe("the hour", () => {
  it("drifts to night the short way, never in a jump", () => {
    for (const from of [9, 12, 15, 17.5, 19, 6]) {
      let last = filmHour(-1, from);
      expect(last).toBeCloseTo(from, 5);
      for (let k = -1; k <= 1; k += 0.001) {
        const h = filmHour(k, from);
        // 20 s for the eastbound leg (k -1..0), ~8 s per 0.1 of path after.
        expect(hourGap(h, last), `from ${from} k=${k}`).toBeLessThan(0.08);
        last = h;
      }
      expect(filmHour(0.2, from)).toBeCloseTo(21, 5);
      expect(filmHour(1, from)).toBeCloseTo(21, 5);
    }
    expect(filmHour(0.5, 23)).toBe(23);
    expect(filmHour(0.5, 2)).toBe(2);
  });
  it("hands the hour back smoothly", () => {
    expect(handBackHour(0, 21, 15)).toBeCloseTo(21, 5);
    expect(handBackHour(HAND_BACK, 21, 15)).toBeCloseTo(15, 5);
    expect(handBackHour(HAND_BACK, 21, 2)).toBeCloseTo(2, 5);
    let last = 21;
    for (let t = 0; t <= HAND_BACK; t += 1 / 60) {
      const h = handBackHour(t, 21, 9);
      expect(hourGap(h, last)).toBeLessThan(0.08);
      last = h;
    }
  });
});

describe("the village bed", () => {
  it("fades out past the lip and back in at the gate, never in a step", () => {
    expect(villageDuck(-1)).toBe(-8);
    expect(villageDuck(0.4)).toBeLessThanOrEqual(-39);
    expect(villageDuck(1)).toBe(-8);
    let last = villageDuck(-1);
    for (let k = -1; k <= 1; k += 0.002) {
      expect(Math.abs(villageDuck(k) - last)).toBeLessThan(2);
      last = villageDuck(k);
    }
  });
});
