import { describe, expect, it } from "vitest";
import { check, freshInput, newHoops, release, startShot, steal, dash, tryBlock, jump, stepHoops, METER, STEAL, VERSUS_TO, type Hoops, type HoopsEvent } from "../src/game/core/hoops";
import { botInput, botMemory, type BotName } from "../src/game/core/hoopsBots";

/** A solo bot game, hashed: the one-player path must never change. */
function soloHash(seed: number, bot: BotName) {
  const g = newHoops("1v1", "classmate", seed);
  const m = botMemory(0.04);
  const input = freshInput();
  let h = 0;
  for (let i = 0; i < 60 * 90 && !g.over; i++) {
    botInput(g, bot, m, input);
    stepHoops(g, input);
    h = Math.imul(h ^ Math.round(g.p.x * 1000) ^ (Math.round(g.r.z * 1000) << 8) ^ g.score[0] ^ (g.score[1] << 5), 2654435761) >>> 0;
  }
  return [h, g.score[0], g.score[1], g.rng];
}

/** A versus game with a bot on each side; P1 gets the first ball unless `p2First`. */
function duel(seed: number, a: BotName, b: BotName, p2First = false, jitter = 0.04) {
  const g = newHoops("1v1", "classmate", seed, true);
  if (p2First) check(g, 1, false);
  const m0 = botMemory(jitter),
    m1 = botMemory(jitter);
  const i0 = freshInput(),
    i1 = freshInput();
  const events = new Set<HoopsEvent["k"]>();
  for (let i = 0; i < 60 * 600 && !g.over; i++) {
    botInput(g, a, m0, i0, 0);
    botInput(g, b, m1, i1, 1);
    stepHoops(g, i0, 1 / 60, i1);
    for (const e of g.events) events.add(e.k);
  }
  return { g, events };
}

/** P`who` holding the ball at (x, z), the defender `gap` toward the rim, clock running. */
function setup(who: 0 | 1, x: number, z: number, gap: number, seed = 7): Hoops {
  const g = newHoops("1v1", "classmate", seed, true);
  check(g, who, false);
  g.t = g.checkUntil + 0.01;
  const a = who ? g.r : g.p,
    d = who ? g.p : g.r;
  a.x = x;
  a.z = z;
  d.x = x;
  d.z = z - gap;
  return g;
}

describe("Blacktop versus", () => {
  it("leaves the one-player path untouched (hash of seeded bot games)", () => {
    expect([soloHash(3, "mixer"), soloHash(11, "driver")]).toEqual([
      [4102285926, 14, 5, -1338082728],
      [4257202897, 6, 4, 744729557],
    ]);
  });

  it("routes P1's input only to the player and P2's only to the rival actor", () => {
    const g = newHoops("1v1", "classmate", 5, true);
    g.t = g.checkUntil;
    const r0 = { x: g.r.x, z: g.r.z },
      p0 = { x: g.p.x, z: g.p.z };
    const go = { ...freshInput(), mx: 1 };
    for (let i = 0; i < 30; i++) stepHoops(g, go, 1 / 60, freshInput());
    expect(g.p.x).toBeGreaterThan(p0.x + 0.5);
    expect(g.r).toMatchObject(r0);
    for (let i = 0; i < 30; i++) stepHoops(g, freshInput(), 1 / 60, freshInput()); // P1 coasts to a stop
    const p1 = { x: g.p.x, z: g.p.z };
    for (let i = 0; i < 30; i++) stepHoops(g, freshInput(), 1 / 60, { ...freshInput(), mx: -1 });
    expect(g.p).toMatchObject(p1);
    expect(g.r.x).toBeLessThan(r0.x - 0.5);
  });

  it("Player 2 gathers, releases in the green and scores", () => {
    const g = setup(1, 0, 0.5, 4, 9);
    const t = 60 * 4;
    let scored = false;
    for (let i = 0; i < t && !scored; i++) {
      const charge = i === 1 ? METER.jumper.centre : undefined;
      stepHoops(g, freshInput(), 1 / 60, { ...freshInput(), shoot: i < 2, charge });
      scored = g.events.some((e) => e.k === "make" && e.who === 1) || g.score[1] > 0;
    }
    expect(g.score[1]).toBeGreaterThan(0);
    expect(g.score[0]).toBe(0);
  });

  it("gives Player 2 exactly Player 1's make chance from the mirrored spot", () => {
    for (const [x, z, gap, power] of [
      [2, 0, 3, 0.62],
      [-1.5, -1, 1.2, 0.58],
      [4.5, 1.5, 1.8, 0.7],
      [0.5, -3.5, 0.9, 0.55],
    ]) {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const a = setup(0, x, z, gap, seed),
          b = setup(1, -x, z, gap, seed);
        startShot(a, 0);
        startShot(b, 1);
        release(a, 0, power);
        release(b, 1, power);
        expect([b.ball.made, b.ball.contest, b.ball.green, b.ball.value, b.ball.kind]).toEqual([a.ball.made, a.ball.contest, a.ball.green, a.ball.value, a.ball.kind]);
      }
    }
  });

  it("a steal lands only inside the handler's juke window; a reach freezes the defender", () => {
    for (const who of [0, 1] as const) {
      const g = setup(who, 1, 1, 0.9);
      const def = who ? 0 : 1;
      steal(g, def);
      expect(g.ball.holder).toBe(who);
      expect(g.events.at(-1)?.k).toBe("stealMiss");
      const frozen = (def ? g.r : g.p).frozenUntil;
      expect(frozen - g.t).toBeCloseTo(STEAL.miss, 6);
      const h = setup(who, 1, 1, 0.9);
      dash(h, who, 1, 0);
      h.t += STEAL.window / 2;
      steal(h, def);
      expect(h.ball.holder).toBe(def);
      const late = setup(who, 1, 1, 0.9);
      dash(late, who, 1, 0);
      late.t += STEAL.window + 0.01;
      steal(late, def);
      expect(late.ball.holder).toBe(who);
    }
  });

  it("the block rule is the same for both defenders", () => {
    for (const gap of [0.8, 1.2, 1.5])
      for (const seed of [1, 2, 3, 4]) {
        const a = setup(0, 1, 0, gap, seed),
          b = setup(1, -1, 0, gap, seed);
        startShot(a, 0);
        startShot(b, 1);
        release(a, 0, 0.62);
        release(b, 1, 0.62);
        a.t += 0.03;
        b.t += 0.03;
        jump(a, 1);
        jump(b, 0);
        tryBlock(a, 1);
        tryBlock(b, 0);
        expect(b.ball.phase).toBe(a.ball.phase);
      }
  });

  it("never heats up, bites, chases down or catches fire; ends at 11 with the right winner", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const { g, events } = duel(seed, "mixer", seed % 2 ? "driver" : "mixer");
      events.forEach((e) => seen.add(e));
      expect(g.over).toBe(true);
      expect(Math.max(...g.score)).toBeGreaterThanOrEqual(VERSUS_TO);
      expect(Math.max(...g.score)).toBeLessThanOrEqual(VERSUS_TO + 3);
      expect(g.score[g.winner as 0 | 1]).toBe(Math.max(...g.score));
      expect(g.heat).toBe(0);
      expect(g.fire).toBe(false);
    }
    for (const k of ["heat", "fire", "bite"]) expect(seen.has(k as HoopsEvent["k"]), k).toBe(false);
    expect(seen.has("make")).toBe(true);
  });

  it("is fair: the same bot on both sides wins 40-60% for Player 1 over 200 seeds", () => {
    let p1 = 0;
    for (let seed = 1; seed <= 200; seed++) if (duel(seed, "mixer", "mixer", seed % 2 === 0).g.winner === 0) p1++;
    expect(p1).toBeGreaterThanOrEqual(80);
    expect(p1).toBeLessThanOrEqual(120);
  });
});
