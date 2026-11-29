import { describe, expect, it } from "vitest";
import { createGame, EV_PERFECT, leadPoint, MAX_RANGE, neededPowerFor, newInput, QB, step, T1, TARGET_BAND, type GameState } from "../../src/game/core/football";
import { chargeFill, chargePower, gradeCharge, G_EARLY, G_LATE, G_OVER, G_PERFECT, G_PUMP, G_TAP, sweetS } from "../../src/game/core/football";
import { throwBall } from "../../src/game/core/football/throw";
import { setRoutes } from "../../src/game/core/football/state";
import { showsAim, showsLeadHint, tintFor } from "../../src/game/scenes/football/throwView";

function live(seed: number, pick = 1, t = 0.8): GameState {
  const s = createGame({ seed });
  s.pick = pick;
  setRoutes(s);
  step(s, { ...newInput(), snap: true });
  const i = newInput();
  for (let k = 0; k < Math.round(t * 60); k++) step(s, i);
  return s;
}

describe("charge timing", () => {
  it("sweetS grows with p* and stays in 0.42–0.72 s; the fill is 1 on it", () => {
    let prev = 0;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const w = sweetS(p);
      expect(w).toBeGreaterThan(prev);
      expect(w).toBeGreaterThanOrEqual(0.42);
      expect(w).toBeLessThanOrEqual(0.72 + 1e-9);
      expect(chargeFill(w, p)).toBeCloseTo(1, 9);
      prev = w;
    }
  });
  it("grades at the boundaries", () => {
    for (const p of [0.2, 0.5, 0.9]) {
      const w = sweetS(p);
      expect(gradeCharge(0.11, p)).toBe(G_TAP);
      expect(gradeCharge(w - 0.08, p)).toBe(G_EARLY);
      expect(gradeCharge(w - 0.069, p)).toBe(G_PERFECT);
      expect(gradeCharge(w + 0.069, p)).toBe(G_PERFECT);
      expect(gradeCharge(w + 0.1, p)).toBe(G_LATE);
      expect(gradeCharge(w + 0.2, p)).toBe(G_OVER);
      expect(gradeCharge(w + 0.46, p)).toBe(G_PUMP);
    }
  });
  it("power: tap, early, late are auto; perfect is p*; over is past the band; pump throws nothing", () => {
    for (const p of [0.2, 0.5, 0.8]) {
      const w = sweetS(p);
      expect(chargePower(G_TAP, 0.05, p)).toBe(-1);
      expect(chargePower(G_EARLY, w - 0.2, p)).toBe(-1);
      expect(chargePower(G_LATE, w + 0.1, p)).toBe(-1);
      expect(chargePower(G_PERFECT, w, p)).toBe(p);
      for (const late of [0.17, 0.3, 0.45]) {
        const q = chargePower(G_OVER, w + late, p);
        expect(q).toBeGreaterThan(Math.min(1, p + TARGET_BAND));
        expect(q).toBeLessThanOrEqual(1);
      }
      expect(Number.isNaN(chargePower(G_PUMP, w + 0.5, p))).toBe(true);
    }
  });
});

describe("charge through the rules", () => {
  it("a perfect grade sets s.perfect and emits EV_PERFECT (4 receivers, 3 snap times)", () => {
    for (const t of [0.4, 0.9, 1.4]) {
      const base = live(7, 1, t);
      if (base.phase !== "live") continue;
      for (let i = T1; i < T1 + 4; i++) {
        const s = structuredClone(base);
        const p = neededPowerFor(s, i);
        const hold = sweetS(p);
        const g = gradeCharge(hold, p);
        expect(g).toBe(G_PERFECT);
        step(s, { ...newInput(), throwTarget: i, throwPower: chargePower(g, hold, p) });
        expect(s.phase).toBe("air");
        expect(s.perfect).toBe(true);
        expect(Array.from(s.events.slice(0, s.eventCount))).toContain(EV_PERFECT);
      }
    }
  });
  it("early lands near the lead point and is not perfect; over lands well past it (or stays on target when capped)", () => {
    for (const seed of [3, 7, 11])
      for (const t of [0.5, 1.0]) {
        const base = live(seed, 1, t);
        if (base.phase !== "live") continue;
        for (let i = T1; i < T1 + 4; i++) {
          const l = leadPoint(base, i);
          const lx = l[0],
            ly = l[1],
            d = l[3];
          const p = Math.min(1, d / MAX_RANGE);
          const w = sweetS(p);
          const e = structuredClone(base);
          throwBall(e, i, 0, 0, chargePower(gradeCharge(w - 0.15, p), w - 0.15, p));
          expect(e.perfect).toBe(false);
          expect(Math.hypot(e.ball[5] - lx, e.ball[6] - ly)).toBeLessThan(0.02 * d + 2.6);
          const o = structuredClone(base);
          const hold = w + 0.2;
          throwBall(o, i, 0, 0, chargePower(gradeCharge(hold, p), hold, p));
          const qx = base.x[QB],
            qy = base.y[QB];
          const along = ((o.ball[5] - qx) * (lx - qx) + (o.ball[6] - qy) * (ly - qy)) / (d || 1);
          if (p > 0.84) expect(Math.hypot(o.ball[5] - lx, o.ball[6] - ly)).toBeLessThan(0.02 * d + 2.6);
          else expect(along - d).toBeGreaterThanOrEqual(6 - (0.02 * d + 2.5));
        }
      }
  });
});

/** Seeded release-time Monte Carlo (PLAN_FB_THROW §6). */
function monteCarlo(bias: number, sigma: number, n = 20000) {
  let a = 12345;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  let perfect = 0,
    over = 0,
    pump = 0;
  for (let k = 0; k < n; k++) {
    const p = 0.15 + rnd() * 0.75;
    const hold = Math.max(0, sweetS(p) + bias + sigma * gauss());
    const g = gradeCharge(hold, p);
    if (g === G_PERFECT) perfect++;
    else if (g === G_OVER) over++;
    else if (g === G_PUMP) pump++;
  }
  return { perfect: perfect / n, over: over / n, pump: pump / n };
}

describe("charge tuning bands", () => {
  it("first-timer (−50 ms, σ 150 ms): perfect 25–45 %, overthrown ≤ 12 %, pump ≤ 2 %", () => {
    const r = monteCarlo(-0.05, 0.15);
    expect(r.perfect).toBeGreaterThanOrEqual(0.25);
    expect(r.perfect).toBeLessThanOrEqual(0.45);
    expect(r.over).toBeLessThanOrEqual(0.12);
    expect(r.pump).toBeLessThanOrEqual(0.02);
  });
  it("practiced (0, σ 50 ms): perfect ≥ 78 %, overthrown ≤ 2 %, no pump", () => {
    const r = monteCarlo(0, 0.05);
    expect(r.perfect).toBeGreaterThanOrEqual(0.78);
    expect(r.over).toBeLessThanOrEqual(0.02);
    expect(r.pump).toBe(0);
  });
  it("masher (taps under 120 ms): always the safe pass", () => {
    for (let h = 0; h < 0.12; h += 0.01) for (const p of [0.15, 0.5, 0.9]) expect(chargePower(gradeCharge(h, p), h, p)).toBe(-1);
  });
});

describe("versus guard", () => {
  it("no aim, lead hint or tint in versus; tint follows the rival tiers", () => {
    expect(showsAim("versus")).toBe(false);
    expect(showsLeadHint("versus", true)).toBe(false);
    for (let r = 0; r < 6; r++) for (const sel of [true, false]) expect(tintFor("versus", r, sel)).toBe(false);
    expect(showsAim("season")).toBe(true);
    expect(showsLeadHint("season", true)).toBe(true);
    expect(showsLeadHint("season", false)).toBe(false);
    for (const sel of [true, false]) {
      expect(tintFor("tutorial", 3, sel)).toBe(true);
      expect(tintFor("season", 0, sel)).toBe(true);
      expect(tintFor("season", 1, sel)).toBe(true);
      expect(tintFor("season", 2, sel)).toBe(sel);
      expect(tintFor("season", 3, sel)).toBe(sel);
      expect(tintFor("season", 4, sel)).toBe(false);
      expect(tintFor("season", 5, sel)).toBe(false);
    }
  });
});
