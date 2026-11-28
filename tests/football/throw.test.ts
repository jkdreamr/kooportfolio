import { describe, expect, it } from "vitest";
import { ballZ, CATCH_Z, createGame, flightTime, leadPoint, newInput, RELEASE_Z, routePos, step, T1, type GameState } from "../../src/game/core/football";
import { resolveArrival, throwBall } from "../../src/game/core/football/throw";
import { setRoutes } from "../../src/game/core/football/state";
import { MAN0, SLOTS } from "../../src/game/core/football/constants";

function live(seed: number, pick = 1, t = 0.8): GameState {
  const s = createGame({ seed });
  s.pick = pick;
  setRoutes(s);
  step(s, { ...newInput(), snap: true });
  const i = newInput();
  for (let k = 0; k < Math.round(t * 60); k++) step(s, i);
  return s;
}

describe("lead arc", () => {
  it("leadPoint is within 0.3 yd of where the receiver's route puts it at arrival, for every route at three times", () => {
    for (let pick = 0; pick < 3; pick++)
      for (const t of [0.4, 1.0, 1.8]) {
        const s = live(7, pick, t);
        if (s.phase !== "live") continue;
        for (let i = T1; i < T1 + 4; i++) {
          const l = leadPoint(s, i);
          const o = routePos(s.route[i], s.side[i], s.t + l[2]);
          const ex = Math.max(0.6, Math.min(27.4, s.ax[i] + o[0])),
            ey = Math.min(109, s.ay[i] + o[1]);
          expect(Math.hypot(l[0] - ex, l[1] - ey)).toBeLessThan(0.3);
        }
      }
  });
  it("the arc leaves at the release height and lands at the catch height after T", () => {
    for (const d of [5, 20, 46]) {
      const T = flightTime(d);
      expect(ballZ(0, T)).toBeCloseTo(RELEASE_Z, 6);
      expect(ballZ(T, T)).toBeCloseTo(CATCH_Z, 6);
      expect(ballZ(T / 2, T)).toBeGreaterThan(RELEASE_Z);
    }
  });
  it("power: perfect within ±0.06 of p*, on target within ±0.15, else short/long along the line", () => {
    const s = live(3, 1, 0.9);
    const l = leadPoint(s, 2);
    const pStar = l[3] / 46;
    const lx = l[0],
      ly = l[1];
    const a = structuredClone(s);
    throwBall(a, 2, 0, 0, pStar + 0.03);
    expect(a.perfect).toBe(true);
    const b = structuredClone(s);
    throwBall(b, 2, 0, 0, pStar + 0.1);
    expect(b.perfect).toBe(false);
    expect(Math.hypot(b.ball[5] - lx, b.ball[6] - ly)).toBeLessThan(3);
    const c = structuredClone(s);
    throwBall(c, 2, 0, 0, pStar + 0.3);
    expect(Math.hypot(c.ball[5] - s.x[0], c.ball[6] - s.y[0])).toBeGreaterThan(l[3] + 8);
    const auto = structuredClone(s);
    throwBall(auto, 2, 0, 0, -1);
    expect(auto.perfect).toBe(false);
  });
  it("scatter stays inside its radius", () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = live(seed, 2, 1.1);
      if (s.phase !== "live") continue;
      const l = leadPoint(s, 1);
      const lx = l[0],
        ly = l[1],
        d = l[3];
      throwBall(s, 1, 0, 0, -1);
      expect(Math.hypot(s.ball[5] - lx, s.ball[6] - ly)).toBeLessThanOrEqual(0.02 * d + 1.5 + 1.0 + 1e-9);
    }
  });
  it("free throws magnetise to a lead point within 4 yd", () => {
    const s = live(5, 1, 0.9);
    const l = leadPoint(s, 3);
    const lx = l[0],
      ly = l[1];
    throwBall(s, -1, lx + 2, ly - 1, -1);
    expect(s.thrownTo).toBe(3);
  });
});

describe("catch and interception", () => {
  function arrive(seed: number, dr: number, dd: number) {
    const s = createGame({ seed, rival: 5 });
    s.phase = "air";
    s.ball[5] = 14;
    s.ball[6] = 50;
    s.perfect = false;
    for (let k = 1; k < SLOTS; k++) {
      s.x[k] = 1;
      s.y[k] = 5;
    }
    s.x[T1] = 14 + dr;
    s.y[T1] = 50;
    s.x[MAN0] = 14 - dd;
    s.y[MAN0] = 50;
    resolveArrival(s);
    return s;
  }
  it("a ball 2 yd behind a defender (no receiver near) is never caught", () => {
    for (let seed = 1; seed <= 1000; seed++) expect(arrive(seed, 4, 0.5).end === "none" && arrive(seed, 4, 0.5).phase === "run").toBe(false);
  });
  it("openness ≥ 1.5 yd is never intercepted (1,000 seeds)", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const s = arrive(seed, 0.2, 1.8);
      expect(s.end).not.toBe("pick");
      expect(s.phase).toBe("run");
    }
  });
  it("a defender closer than the receiver often picks it off", () => {
    let picks = 0;
    for (let seed = 1; seed <= 1000; seed++) if (arrive(seed, 1.4, 0.2).end === "pick") picks++;
    expect(picks).toBeGreaterThan(150);
  });
});
