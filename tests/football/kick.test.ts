import { describe, expect, it } from "vitest";
import { attemptFor, perfectTimes, resolveAttempt } from "../../src/game/core/stadiumChallenge";
import { BAR_SPEED, newKick, pressKick, runKick, tickKick, type KickSpec } from "../../src/game/scenes/football/kick";

const spec = (kind: KickSpec["kind"], yards: number, rung: number, kickNo = 0, seed = 5): KickSpec => ({ kind, yards, rung, kickNo, seed });

describe("in-frame kick", () => {
  it("presses at perfectTimes give Good (PAT, 30, 40, 50 yd)", () => {
    for (const sp of [spec("pat", 33, 0), spec("fg", 30, 4), spec("fg", 40, 5), spec("fg", 50, 6), spec("tie", 42, 8)])
      for (let kickNo = 0; kickNo < 6; kickNo++) {
        const s = { ...sp, kickNo };
        const p = perfectTimes(attemptFor(s.seed, s.rung, s.kickNo, s.yards));
        const k = runKick(s, (stage, t) => (stage === "power" ? t + 1 / 60 >= p.powerT : t + 1 / 60 >= p.aimT));
        expect(k.result, `${s.kind} ${s.yards} #${kickNo}`).toBe("Good");
      }
  });
  it("adds no rule: any (powerT, aimT) gives resolveAttempt's result", () => {
    const sp = spec("fg", 45, 6, 2, 9);
    const a = attemptFor(sp.seed, sp.rung, sp.kickNo, sp.yards);
    for (let pt = 0.1; pt < 1.5; pt += 0.13)
      for (let at = 0.05; at < 1.6; at += 0.17) {
        const k = newKick(sp);
        k.t = pt;
        pressKick(k);
        k.t = at;
        pressKick(k);
        expect(k.result).toBe(resolveAttempt(a, pt, at).result);
      }
  });
  it("a missed clock is Blocked; the PAT has no clocks", () => {
    const fg = runKick(spec("fg", 47, 6), () => false);
    expect(fg.result).toBe("Blocked");
    const pat = newKick(spec("pat", 33, 0));
    for (let i = 0; i < 600; i++) tickKick(pat, 1 / 60);
    expect(pat.stage).toBe("power");
    expect(pat.attempt.spot.wind).toBe(0);
  });
  it("runKick takes an injected press reader and finishes", () => {
    let calls = 0;
    const k = runKick(spec("pat", 33, 0), (stage, t) => {
      calls++;
      return t > 0.5;
    });
    expect(calls).toBeGreaterThan(10);
    expect(k.stage).toBe("done");
    expect(k.result).not.toBeNull();
  });
  it("difficulty: a human-like press (60 ms noise) makes the PAT ≥ 92% and a 45-yarder 45–70%", () => {
    let seed = 99;
    const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd() * 0.999999)) * Math.cos(2 * Math.PI * rnd());
    const rate = (sp: (i: number) => KickSpec, n = 1500) => {
      let good = 0;
      for (let i = 0; i < n; i++) {
        const s = sp(i);
        const k = newKick(s);
        const p = perfectTimes(k.attempt);
        const v = BAR_SPEED[s.kind];
        // Wall-clock press times with noise, then into bar time.
        const pt = Math.max(0, p.powerT / v + gauss() * 0.06) * v,
          at = Math.max(0, p.aimT / v + gauss() * 0.06) * v;
        k.t = pt;
        pressKick(k);
        k.t = at;
        pressKick(k);
        if (k.result === "Good") good++;
      }
      return good / n;
    };
    expect(rate((i) => spec("pat", 33, 0, i % 7, 1000 + i))).toBeGreaterThanOrEqual(0.92);
    const fg = rate((i) => spec("fg", 45, 4 + (i % 4), i % 7, 1000 + i));
    expect(fg).toBeGreaterThanOrEqual(0.45);
    expect(fg).toBeLessThanOrEqual(0.7);
  });
});
